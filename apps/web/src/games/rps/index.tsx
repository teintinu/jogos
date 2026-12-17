import { makeModule } from '../../components/GameKit';
import { GameBoard } from './components/GameBoard';
import { HelpRules } from './components/HelpRules';

export default makeModule('Pedra, Papel e Tesoura', GameBoard, HelpRules);
