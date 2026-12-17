import type { PeerMessage, RtcSignal } from '@jogos/shared';

const ICE_SERVERS: RTCIceServer[] = [
  { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
  // Para redes restritivas, adicione um TURN próprio (ex.: coturn) via env:
  ...(import.meta.env.VITE_TURN_URL
    ? [
        {
          urls: import.meta.env.VITE_TURN_URL as string,
          username: import.meta.env.VITE_TURN_USERNAME as string | undefined,
          credential: import.meta.env.VITE_TURN_CREDENTIAL as string | undefined,
        },
      ]
    : []),
];

/**
 * Canal P2P (WebRTC DataChannel) entre dois jogadores.
 * O servidor só repassa a sinalização (offer/answer/ice) — depois disso os dados vão direto.
 * O peer "impolite" (menor id) cria o canal e a oferta.
 */
export class PeerLink {
  private pc: RTCPeerConnection;
  private channel: RTCDataChannel | null = null;
  private pendingIce: RTCIceCandidateInit[] = [];
  readonly initiator: boolean;
  private closed = false;

  constructor(
    me: string,
    readonly peerId: string,
    private readonly sendSignal: (signal: RtcSignal) => void,
    private readonly onMessage: (msg: PeerMessage) => void,
    private readonly onOpenChange: (open: boolean) => void,
  ) {
    this.initiator = me < peerId;
    this.pc = new RTCPeerConnection({ iceServers: ICE_SERVERS });
    this.pc.onicecandidate = (e) => {
      if (e.candidate) this.sendSignal({ kind: 'ice', candidate: e.candidate.toJSON() });
    };
    this.pc.ondatachannel = (e) => this.attach(e.channel);
    this.pc.onconnectionstatechange = () => {
      if (['failed', 'closed', 'disconnected'].includes(this.pc.connectionState))
        this.onOpenChange(false);
    };
    if (this.initiator) {
      this.attach(this.pc.createDataChannel('game', { ordered: true }));
      void this.makeOffer();
    }
  }

  get isOpen(): boolean {
    return this.channel?.readyState === 'open';
  }

  send(msg: PeerMessage): boolean {
    if (!this.isOpen || !this.channel) return false;
    this.channel.send(JSON.stringify(msg));
    return true;
  }

  async handleSignal(signal: RtcSignal) {
    if (this.closed) return;
    try {
      if (signal.kind === 'offer') {
        await this.pc.setRemoteDescription({ type: 'offer', sdp: signal.sdp });
        await this.flushIce();
        await this.pc.setLocalDescription(await this.pc.createAnswer());
        this.sendSignal({ kind: 'answer', sdp: this.pc.localDescription?.sdp ?? '' });
      } else if (signal.kind === 'answer') {
        if (this.pc.signalingState !== 'have-local-offer') return;
        await this.pc.setRemoteDescription({ type: 'answer', sdp: signal.sdp });
        await this.flushIce();
      } else if (signal.kind === 'ice') {
        const c = signal.candidate as RTCIceCandidateInit;
        if (this.pc.remoteDescription) await this.pc.addIceCandidate(c);
        else this.pendingIce.push(c);
      }
    } catch (err) {
      console.warn('[rtc] sinalização falhou', err);
    }
  }

  close() {
    this.closed = true;
    this.channel?.close();
    this.pc.close();
    this.onOpenChange(false);
  }

  private async makeOffer() {
    try {
      await this.pc.setLocalDescription(await this.pc.createOffer());
      this.sendSignal({ kind: 'offer', sdp: this.pc.localDescription?.sdp ?? '' });
    } catch (err) {
      console.warn('[rtc] oferta falhou', err);
    }
  }

  private async flushIce() {
    const list = this.pendingIce;
    this.pendingIce = [];
    for (const c of list) await this.pc.addIceCandidate(c).catch(() => {});
  }

  private attach(channel: RTCDataChannel) {
    this.channel = channel;
    channel.onopen = () => this.onOpenChange(true);
    channel.onclose = () => this.onOpenChange(false);
    channel.onmessage = (e) => {
      try {
        this.onMessage(JSON.parse(e.data) as PeerMessage);
      } catch {
        /* ignora mensagens inválidas */
      }
    };
  }
}
