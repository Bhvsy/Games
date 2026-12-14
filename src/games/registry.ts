import { GameInstance } from '../types/arcade';
import { CyberMinesweeperGame } from './cyberMinesweeper';
import { GravityPulseGame } from './gravityPulse';
import { HyperSnakeXGame } from './hyperSnakeX';
import { ImpulseOverrideGame } from './impulseOverride';
import { Neon2048Game } from './neon2048';
import { NeonBrickShatterGame } from './neonBrickShatter';
import { NeonMetroDashGame } from './neonMetroDash';
import { ParticleSandboxGame } from './particleSandbox';
import { PhantomMemoryGame } from './phantomMemory';
import { StarfieldBlasterGame } from './starfieldBlaster';
import { StroopGlitchGame } from './stroopGlitch';
import { TicTacToeAiGame } from './ticTacToeAi';
import { TimeParadoxGame } from './timeParadox';

export function createGameInstance(gameId: string): GameInstance {
  switch (gameId) {
    case 'neon-metro-dash':
      return new NeonMetroDashGame();
    case 'gravity-pulse':
      return new GravityPulseGame();
    case 'hyper-snake-x':
      return new HyperSnakeXGame();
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
    case 'neon-brick-shatter':
      return new NeonBrickShatterGame();
    case 'particle-sandbox':
      return new ParticleSandboxGame();
    case 'neon-2048':
      return new Neon2048Game();
    case 'tic-tac-toe-ai':
      return new TicTacToeAiGame();
    case 'cyber-minesweeper':
      return new CyberMinesweeperGame();
    default:
      throw new Error(`Unknown game ID: ${gameId}`);
  }
}
