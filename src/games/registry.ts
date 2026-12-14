import { GameInstance } from '../types/arcade';
import { AsteroidDriftGame } from './asteroidDrift';
import { BubbleBurstGame } from './bubbleBurst';
import { ConnectFourGame } from './connectFour';
import { CrossyNeonGame } from './crossyNeon';
import { CyberMinesweeperGame } from './cyberMinesweeper';
import { CyberPacmanGame } from './cyberPacman';
import { DinoSprintGame } from './dinoSprint';
import { FruitSlicerGame } from './fruitSlicer';
import { GravityPulseGame } from './gravityPulse';
import { HelixJumpGame } from './helixJump';
import { HyperSnakeXGame } from './hyperSnakeX';
import { ImpulseOverrideGame } from './impulseOverride';
import { MemoryMatchGame } from './memoryMatch';
import { Neon2048Game } from './neon2048';
import { NeonBrickShatterGame } from './neonBrickShatter';
import { NeonChessMiniGame } from './neonChessMini';
import { NeonMetroDashGame } from './neonMetroDash';
import { NeonPongGame } from './neonPong';
import { NeonSolitaireGame } from './neonSolitaire';
import { NeonTetrisGame } from './neonTetris';
import { NeonWordleGame } from './neonWordle';
import { ParticleSandboxGame } from './particleSandbox';
import { PhantomMemoryGame } from './phantomMemory';
import { ReactionF1Game } from './reactionF1';
import { SimonPulseGame } from './simonPulse';
import { SpaceInvadersGame } from './spaceInvaders';
import { StackTowerGame } from './stackTower';
import { StarfieldBlasterGame } from './starfieldBlaster';
import { StroopGlitchGame } from './stroopGlitch';
import { SudokuNeonGame } from './sudokuNeon';
import { TicTacToeAiGame } from './ticTacToeAi';
import { TimeParadoxGame } from './timeParadox';
import { WhackAGlitchGame } from './whackAGlitch';

export function createGameInstance(gameId: string): GameInstance {
  switch (gameId) {
    case 'neon-tetris':
      return new NeonTetrisGame();
    case 'neon-metro-dash':
      return new NeonMetroDashGame();
    case 'cyber-pacman':
      return new CyberPacmanGame();
    case 'hyper-snake-x':
      return new HyperSnakeXGame();
    case 'neon-2048':
      return new Neon2048Game();
    case 'neon-chess-mini':
      return new NeonChessMiniGame();
    case 'neon-wordle':
      return new NeonWordleGame();
    case 'dino-sprint':
      return new DinoSprintGame();
    case 'gravity-pulse':
      return new GravityPulseGame();
    case 'sudoku-neon':
      return new SudokuNeonGame();
    case 'cyber-minesweeper':
      return new CyberMinesweeperGame();
    case 'neon-solitaire':
      return new NeonSolitaireGame();
    case 'fruit-slicer':
      return new FruitSlicerGame();
    case 'neon-brick-shatter':
      return new NeonBrickShatterGame();
    case 'neon-pong':
      return new NeonPongGame();
    case 'space-invaders':
      return new SpaceInvadersGame();
    case 'crossy-neon':
      return new CrossyNeonGame();
    case 'stack-tower':
      return new StackTowerGame();
    case 'connect-four':
      return new ConnectFourGame();
    case 'tic-tac-toe-ai':
      return new TicTacToeAiGame();
    case 'bubble-burst':
      return new BubbleBurstGame();
    case 'asteroid-drift':
      return new AsteroidDriftGame();
    case 'helix-jump':
      return new HelixJumpGame();
    case 'simon-pulse':
      return new SimonPulseGame();
    case 'whack-a-glitch':
      return new WhackAGlitchGame();
    case 'memory-match':
      return new MemoryMatchGame();
    case 'reaction-f1':
      return new ReactionF1Game();
    case 'starfield-blaster':
      return new StarfieldBlasterGame();
    case 'stroop-glitch':
      return new StroopGlitchGame();
    case 'impulse-override':
      return new ImpulseOverrideGame();
    case 'phantom-memory':
      return new PhantomMemoryGame();
    case 'time-paradox':
      return new TimeParadoxGame();
    case 'particle-sandbox':
      return new ParticleSandboxGame();
    default:
      throw new Error(`Unknown game ID: ${gameId}`);
  }
}
