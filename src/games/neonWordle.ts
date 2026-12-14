import { soundEngine } from '../engine/audio';
import { BaseCanvasGame } from './BaseCanvasGame';

const WORDS = [
  'CYBER', 'LASER', 'PULSE', 'NEONX', 'PIXEL', 'SPARK', 'BLAZE', 'HYPER', 'ORBIT', 'SOLAR',
  'GHOST', 'STORM', 'LIGHT', 'FLAME', 'PRISM', 'QUART', 'FROST', 'SONIC', 'TURBO', 'VORTX',
  'QUEST', 'SHIFT', 'DRIFT', 'GLIDE', 'FLASH', 'POWER', 'SPEED', 'TRAIL', 'PHASE', 'ALPHA',
  'OMEGA', 'DELTA', 'SIGMA', 'TITAN', 'NEXUS', 'APEXX', 'BLOOM', 'CHORD', 'CRISP', 'CROWN',
  'DREAM', 'EARTH', 'EMBER', 'FAITH', 'FOCUS', 'FORCE', 'FORGE', 'FRAME', 'FRESH', 'GLEAM',
  'GLOBE', 'GRACE', 'GRAND', 'GRAPH', 'GREEN', 'GUARD', 'GUIDE', 'HEART', 'HONOR', 'HOUSE',
  'HUMAN', 'IDEAL', 'IMAGE', 'INDEX', 'INPUT', 'JEWEL', 'JOLLY', 'JUDGE', 'JUICE', 'KNIFE',
  'KNOCK', 'KNOWN', 'LABEL', 'LANCE', 'LARGE', 'LAUGH', 'LAYER', 'LEARN', 'LEMON', 'LEVEL',
  'LEVER', 'LIMIT', 'LINER', 'LOGIC', 'LOTUS', 'LUCKY', 'LUNAR', 'MAGIC', 'MAJOR', 'MAKER',
  'MANGO', 'MAPLE', 'MARCH', 'MATCH', 'MEDAL', 'MERCY', 'MERGE', 'MERIT', 'METAL', 'METER',
  'METRO', 'MICRO', 'MIGHT', 'MINTY', 'MIRTH', 'MODEL', 'MODEM', 'MONEY', 'MONTH', 'MORAL',
  'MOTOR', 'MOUNT', 'MOUSE', 'MOVIE', 'MUSIC', 'NAVAL', 'NERVE', 'NIGHT', 'NOBLE', 'NOISE',
  'NORTH', 'NOVEL', 'NURSE', 'OCEAN', 'OFFER', 'OLIVE', 'ONION', 'OPERA', 'OPTIC', 'ORDER',
  'ORGAN', 'OTHER', 'OUTER', 'OZONE', 'PAINT', 'PANEL', 'PAPER', 'PARTY', 'PATCH', 'PAUSE',
  'PEACE', 'PEACH', 'PEARL', 'PEDAL', 'PENNY', 'PERCH', 'PETAL', 'PHONE', 'PHOTO', 'PIANO',
  'PIECE', 'PILOT', 'PINCH', 'PITCH', 'PIVOT', 'PLACE', 'PLAIN', 'PLANE', 'PLANT', 'PLATE',
  'PLAZA', 'POINT', 'POISE', 'POLAR', 'POUCH', 'POUND', 'PRESS', 'PRICE', 'PRIDE', 'PRIME',
  'PRINT', 'PRIOR', 'PRIZE', 'PROBE', 'PROOF', 'PROSE', 'PROUD', 'PROVE', 'PROXY', 'PUNCH',
  'PUPIL', 'QUEEN', 'QUERY', 'QUICK', 'QUIET', 'QUILT', 'QUOTA', 'QUOTE', 'RADAR', 'RADIO',
  'RAINY', 'RAISE', 'RALLY', 'RANCH', 'RANGE', 'RAPID', 'RATIO', 'REACH', 'REACT', 'READY',
  'REALM', 'REBEL', 'REIGN', 'RELAX', 'RELAY', 'RELIC', 'REMIX', 'REPAY', 'REPLY', 'RESET',
  'RIDER', 'RIDGE', 'RIFLE', 'RIGHT', 'RIGID', 'RINSE', 'RISEN', 'RIVAL', 'RIVER', 'ROAST',
  'ROBIN', 'ROBOT', 'ROCKY', 'RODEO', 'ROGUE', 'ROMAN', 'ROOST', 'ROTOR', 'ROUGE', 'ROUGH',
  'ROUND', 'ROUTE', 'ROYAL', 'RUGBY', 'RULER', 'RUMOR', 'RURAL', 'RUSTY', 'SAINT', 'SALAD',
  'SALON', 'SALSA', 'SALTY', 'SANDY', 'SAUCE', 'SAUNA', 'SAVOR', 'SCALE', 'SCALP', 'SCARE',
  'SCARF', 'SCARY', 'SCENE', 'SCENT', 'SCOPE', 'SCORE', 'SCOUT', 'SCRAP', 'SCREW', 'SEIZE',
  'SENSE', 'SERUM', 'SERVE', 'SETUP', 'SEVEN', 'SHADE', 'SHAFT', 'SHAKE', 'SHALL', 'SHAME',
  'SHAPE', 'SHARD', 'SHARE', 'SHARK', 'SHARP', 'SHAVE', 'SHAWL', 'SHEAR', 'SHEEN', 'SHEEP',
  'SHEER', 'SHEET', 'SHELF', 'SHELL', 'SHINE', 'SHINY', 'SHIRT', 'SHOCK', 'SHORE', 'SHORT',
  'SHOUT', 'SHOVE', 'SHOWN', 'SHOWY', 'SHRUB', 'SHRUG', 'SIGHT', 'SILKY', 'SILLY', 'SINCE',
  'SIREN', 'SIXTH', 'SIXTY', 'SKATE', 'SKILL', 'SKIMP', 'SKIRT', 'SKULL', 'SLATE', 'SLEEK',
  'SLEEP', 'SLICE', 'SLICK', 'SLIDE', 'SLIME', 'SLING', 'SLOPE', 'SLOTH', 'SMALL', 'SMART',
  'SMASH', 'SMEAR', 'SMELL', 'SMILE', 'SMIRK', 'SMITH', 'SMOKE', 'SMOKY', 'SNACK', 'SNAIL',
  'SNAKE', 'SNARE', 'SNARL', 'SNEAK', 'SNEER', 'SNIDE', 'SNIFF', 'SNIPE', 'SNOOP', 'SNORE',
  'SNORT', 'SNOUT', 'SNOWY', 'SNUCK', 'SNUFF', 'SOAPY', 'SOBER', 'SOGGY', 'SOLID', 'SOLVE',
  'SOUND', 'SOUTH', 'SPACE', 'SPADE', 'SPARE', 'SPASM', 'SPAWN', 'SPEAK', 'SPEAR', 'SPECK',
  'SPELL', 'SPEND', 'SPENT', 'SPICE', 'SPICY', 'SPIKE', 'SPILL', 'SPINE', 'SPINY', 'SPIRE',
  'SPITE', 'SPLIT', 'SPOIL', 'SPOKE', 'SPOOF', 'SPOOK', 'SPOOL', 'SPOON', 'SPORE', 'SPORT',
  'SPOUT', 'SPRAY', 'SPREE', 'SPRIG', 'SPUNK', 'SPURN', 'SPURT', 'SQUAD', 'SQUAT', 'SQUIB',
  'STACK', 'STAFF', 'STAGE', 'STAID', 'STAIN', 'STAIR', 'STAKE', 'STALE', 'STALK', 'STALL',
  'STAMP', 'STAND', 'STANK', 'STARE', 'STARK', 'START', 'STASH', 'STATE', 'STAVE', 'STEAD',
  'STEAK', 'STEAL', 'STEAM', 'STEED', 'STEEL', 'STEEP', 'STEER', 'STERN', 'STICK', 'STIFF',
  'STILL', 'STILT', 'STING', 'STINK', 'STINT', 'STOCK', 'STOIC', 'STOKE', 'STOLE', 'STOMP',
  'STONE', 'STONY', 'STOOD', 'STOOL', 'STOOP', 'STORE', 'STORK', 'STORY', 'STOUT', 'STOVE',
  'STRAP', 'STRAW', 'STRAY', 'STRIP', 'STRUT', 'STUCK', 'STUDY', 'STUFF', 'STUMP', 'STUNG',
  'STUNK', 'STUNT', 'STYLE', 'SUAVE', 'SUGAR', 'SUITE', 'SULKY', 'SULLY', 'SUMAC', 'SUNNY',
  'SUPER', 'SURER', 'SURGE', 'SURLY', 'SUSHI', 'SWAMI', 'SWAMP', 'SWARM', 'SWASH', 'SWATH',
  'SWEAR', 'SWEAT', 'SWEEP', 'SWEET', 'SWELL', 'SWEPT', 'SWIFT', 'SWILL', 'SWINE', 'SWING',
  'SWIRL', 'SWISH', 'SWOON', 'SWOOP', 'SWORD', 'SWORE', 'SWORN', 'SWUNG', 'SYNOD', 'SYRUP',
  'TABBY', 'TABLE', 'TABOO', 'TACIT', 'TACKY', 'TAFFY', 'TAINT', 'TAKEN', 'TAKER', 'TALLY',
  'TALON', 'TAMER', 'TANGO', 'TANGY', 'TAPER', 'TAPIR', 'TARDY', 'TAROT', 'TASTE', 'TASTY',
  'TATTY', 'TAUNT', 'TAWNY', 'TEACH', 'TEARY', 'TEASE', 'TEDDY', 'TEETH', 'TEMPO', 'TENET',
  'TENOR', 'TENSE', 'TENTH', 'TEPEE', 'TEPID', 'TERRA', 'TERSE', 'TESTY', 'THANK', 'THEFT',
  'THEIR', 'THEME', 'THERE', 'THESE', 'THETA', 'THICK', 'THIEF', 'THIGH', 'THING', 'THINK',
  'THIRD', 'THONG', 'THORN', 'THOSE', 'THREE', 'THREW', 'THROB', 'THROW', 'THRUM', 'THUMB',
  'THUMP', 'THYME', 'TIARA', 'TIBIA', 'TIDAL', 'TIGER', 'TIGHT', 'TILDE', 'TIMER', 'TIMID',
  'TIPSY', 'TITLE', 'TOAST', 'TODAY', 'TODDY', 'TOKEN', 'TONAL', 'TONGA', 'TONIC', 'TOOTH',
  'TOPAZ', 'TOPIC', 'TORCH', 'TORSO', 'TORUS', 'TOTAL', 'TOTEM', 'TOUCH', 'TOUGH', 'TOWEL',
  'TOWER', 'TOXIC', 'TOXIN', 'TRACE', 'TRACK', 'TRACT', 'TRADE', 'TRAIN', 'TRAIT', 'TRAMP',
  'TRASH', 'TRAWL', 'TREAD', 'TREAT', 'TREND', 'TRIAD', 'TRIAL', 'TRIBE', 'TRICE', 'TRICK',
  'TRIED', 'TRIPE', 'TRITE', 'TROLL', 'TROOP', 'TROPE', 'TROUT', 'TROVE', 'TRUCE', 'TRUCK',
  'TRUER', 'TRULY', 'TRUMP', 'TRUNK', 'TRUSS', 'TRUST', 'TRUTH', 'TRYST', 'TUBAL', 'TUBER',
  'TULIP', 'TULLE', 'TUMOR', 'TUNIC', 'TUTOR', 'TWANG', 'TWEAK', 'TWEED', 'TWEET', 'TWICE',
  'TWINE', 'TWIRL', 'TWIST', 'TWIXT', 'TYING', 'UDDER', 'ULCER', 'ULTRA', 'UMBRA', 'UNCLE',
  'UNCUT', 'UNDER', 'UNDID', 'UNDUE', 'UNFED', 'UNFIT', 'UNIFY', 'UNION', 'UNITE', 'UNITY',
  'UNLIT', 'UNMET', 'UNSET', 'UNTIE', 'UNTIL', 'UNWED', 'UNZIP', 'UPPER', 'UPSET', 'URBAN',
  'URINE', 'USAGE', 'USHER', 'USING', 'USUAL', 'USURP', 'UTILE', 'UTTER', 'VAGUE', 'VALET',
  'VALID', 'VALOR', 'VALUE', 'VALVE', 'VAPID', 'VAPOR', 'VAULT', 'VAUNT', 'VEGAN', 'VENOM',
  'VENUE', 'VERGE', 'VERSE', 'VERSO', 'VERVE', 'VICAR', 'VIDEO', 'VIGIL', 'VIGOR', 'VILLA',
  'VINYL', 'VIOLA', 'VIPER', 'VIRAL', 'VIRUS', 'VISIT', 'VISOR', 'VISTA', 'VITAL', 'VIVID',
  'VIXEN', 'VOCAL', 'VODKA', 'VOGUE', 'VOICE', 'VOILA', 'VOMIT', 'VOTER', 'VOUCH', 'VOWEL',
  'VYING', 'WACKY', 'WAFER', 'WAGER', 'WAGON', 'WAIST', 'WAIVE', 'WALTZ', 'WARTY', 'WASTE',
  'WATCH', 'WATER', 'WAVER', 'WAXEN', 'WEARY', 'WEAVE', 'WEDGE', 'WEEDY', 'WEIGH', 'WEIRD',
  'WELCH', 'WELSH', 'WENCH', 'WHACK', 'WHALE', 'WHARF', 'WHEAT', 'WHEEL', 'WHELP', 'WHERE',
  'WHICH', 'WHIFF', 'WHILE', 'WHINE', 'WHINY', 'WHIRL', 'WHISK', 'WHITE', 'WHOLE', 'WHOOP',
  'WHOSE', 'WIDEN', 'WIDER', 'WIDOW', 'WIDTH', 'WIELD', 'WIGHT', 'WILLY', 'WIMPY', 'WINCE',
  'WINCH', 'WINDY', 'WISER', 'WISPY', 'WITCH', 'WITTY', 'WOKEN', 'WOMAN', 'WOMEN', 'WOODY',
  'WOOER', 'WOOLY', 'WOOZY', 'WORDY', 'WORLD', 'WORRY', 'WORSE', 'WORST', 'WORTH', 'WOULD',
  'WOUND', 'WOVEN', 'WRACK', 'WRATH', 'WREAK', 'WRECK', 'WREST', 'WRING', 'WRIST', 'WRITE',
  'WRONG', 'WROTE', 'WRUNG', 'WRYLY', 'YACHT', 'YEARN', 'YEAST', 'YIELD', 'YOUNG', 'YOUTH',
  'ZEBRA', 'ZESTY', 'ZONAL',
].filter((w) => w.length === 5 && /^[A-Z]+$/.test(w));

type LetterState = 'empty' | 'typing' | 'absent' | 'present' | 'correct';

interface KeyBox {
  key: string;
  x: number;
  y: number;
  w: number;
  h: number;
}

const KEY_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['ENTER', 'Z', 'X', 'C', 'V', 'B', 'N', 'M', 'DEL'],
];

export class NeonWordleGame extends BaseCanvasGame {
  private target = 'CYBER';
  private rows: string[][] = [];
  private states: LetterState[][] = [];
  private currentRow = 0;
  private currentCol = 0;
  private keyStates: Record<string, LetterState> = {};
  private keyBoxes: KeyBox[] = [];

  private score = 0;
  private streak = 0;
  private solvedCount = 0;
  private message = '';
  private messageTimer = 0;
  private shakeTimer = 0;
  private roundDone: 'none' | 'won' | 'lost' = 'none';
  private nextBtn = { x: 0, y: 0, w: 0, h: 0 };
  private elapsed = 0;
  private startTime = 0;

  protected onInit(): void {
    this.onReset();
  }

  protected onReset(): void {
    this.score = 0;
    this.streak = 0;
    this.solvedCount = 0;
    this.startTime = performance.now();
    this.startNewWord();
  }

  private startNewWord(): void {
    this.target = WORDS[Math.floor(Math.random() * WORDS.length)];
    this.rows = Array.from({ length: 6 }, () => Array(5).fill(''));
    this.states = Array.from({ length: 6 }, () => Array(5).fill('empty'));
    this.currentRow = 0;
    this.currentCol = 0;
    this.keyStates = {};
    this.roundDone = 'none';
    this.message = '';
    this.messageTimer = 0;
    this.shakeTimer = 0;
    this.syncHud();
  }

  private syncHud(): void {
    this.callbacks.onHudUpdate({
      score: this.score,
      secondaryLabel: 'Solved',
      secondaryValue: String(this.solvedCount),
      extraText: this.streak > 0 ? `Streak ×${this.streak}` : '5-Letter Cipher',
    });
  }

  private showMessage(msg: string, dur = 1.8): void {
    this.message = msg;
    this.messageTimer = dur;
  }

  private handleInputKey(k: string): void {
    if (this.status !== 'playing') return;

    if (this.roundDone === 'won') {
      if (k === 'ENTER') {
        soundEngine.click();
        this.startNewWord();
      }
      return;
    }

    if (this.roundDone === 'lost') return;

    if (k === 'DEL' || k === 'BACKSPACE') {
      if (this.currentCol > 0) {
        this.currentCol--;
        this.rows[this.currentRow][this.currentCol] = '';
        this.states[this.currentRow][this.currentCol] = 'empty';
        soundEngine.tick(false);
      }
      return;
    }

    if (k === 'ENTER') {
      this.submitGuess();
      return;
    }

    if (/^[A-Z]$/.test(k) && this.currentCol < 5) {
      this.rows[this.currentRow][this.currentCol] = k;
      this.states[this.currentRow][this.currentCol] = 'typing';
      this.currentCol++;
      soundEngine.tick(true);
    }
  }

  private submitGuess(): void {
    if (this.currentCol < 5) {
      this.shakeTimer = 0.35;
      this.showMessage('Type 5 letters first');
      soundEngine.wrong();
      return;
    }

    const guess = this.rows[this.currentRow].join('');
    const targetArr = this.target.split('');
    const result: LetterState[] = Array(5).fill('absent');
    const used = Array(5).fill(false);

    for (let i = 0; i < 5; i++) {
      if (guess[i] === targetArr[i]) {
        result[i] = 'correct';
        used[i] = true;
      }
    }

    for (let i = 0; i < 5; i++) {
      if (result[i] === 'correct') continue;
      for (let j = 0; j < 5; j++) {
        if (!used[j] && guess[i] === targetArr[j]) {
          result[i] = 'present';
          used[j] = true;
          break;
        }
      }
    }

    this.states[this.currentRow] = result;
    const rank: Record<LetterState, number> = { empty: 0, typing: 1, absent: 2, present: 3, correct: 4 };
    for (let i = 0; i < 5; i++) {
      const ch = guess[i];
      const prev = this.keyStates[ch] || 'empty';
      if (rank[result[i]] > rank[prev]) {
        this.keyStates[ch] = result[i];
      }
    }

    if (guess === this.target) {
      this.streak++;
      this.solvedCount++;
      const attemptsUsed = this.currentRow + 1;
      const pts = (7 - attemptsUsed) * 150 + this.streak * 50;
      this.score += pts;
      this.roundDone = 'won';
      this.showMessage(`SOLVED! +${pts} PTS — Press ENTER for next word`, 6);
      soundEngine.levelUp();
      this.syncHud();
      return;
    }

    this.currentRow++;
    this.currentCol = 0;

    if (this.currentRow >= 6) {
      this.roundDone = 'lost';
      this.showMessage(`Word was ${this.target}`, 4);
      soundEngine.crash();
      this.safeTimeout(() => {
        this.triggerGameOver({
          score: this.score,
          isWin: this.solvedCount > 0,
          reason: `Target was ${this.target}. Solved ${this.solvedCount} words in this session.`,
          stats: [
            { label: 'Target', value: this.target },
            { label: 'Solved', value: String(this.solvedCount) },
          ],
        });
      }, 1500);
    } else {
      const hits = result.filter((s) => s !== 'absent').length;
      if (hits > 0) soundEngine.correct(hits);
      else soundEngine.click();
    }
  }

  protected onKeyDown(e: KeyboardEvent): void {
    if (this.status !== 'playing') return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const key = e.key.toUpperCase();
    if (key === 'ENTER' || key === 'BACKSPACE' || /^[A-Z]$/.test(key)) {
      e.preventDefault();
      this.handleInputKey(key);
    }
  }

  protected onTap(x: number, y: number): void {
    if (this.status !== 'playing') return;

    if (this.roundDone === 'won') {
      const b = this.nextBtn;
      if (x >= b.x && x <= b.x + b.w && y >= b.y && y <= b.y + b.h) {
        soundEngine.click();
        this.startNewWord();
        return;
      }
    }

    for (const kb of this.keyBoxes) {
      if (x >= kb.x && x <= kb.x + kb.w && y >= kb.y && y <= kb.y + kb.h) {
        this.handleInputKey(kb.key);
        return;
      }
    }
  }

  protected onUpdate(dt: number): void {
    this.elapsed += dt;
    if (this.messageTimer > 0) {
      this.messageTimer = Math.max(0, this.messageTimer - dt);
      if (this.messageTimer === 0 && this.roundDone === 'none') this.message = '';
    }
    if (this.shakeTimer > 0) {
      this.shakeTimer = Math.max(0, this.shakeTimer - dt);
    }
  }

  protected onRender(ctx: CanvasRenderingContext2D, w: number, h: number): void {
    const bg = ctx.createLinearGradient(0, 0, 0, h);
    bg.addColorStop(0, '#070b17');
    bg.addColorStop(1, '#0d1428');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // Subtle header info
    const topPad = Math.max(12, h * 0.035);
    const kbAreaH = Math.min(165, h * 0.34);
    const msgH = 26;
    const gridAvailH = h - topPad - kbAreaH - msgH - 22;
    const tileGap = Math.max(5, Math.min(8, Math.floor(gridAvailH * 0.025)));
    const tileSize = Math.max(
      26,
      Math.min(54, Math.floor((gridAvailH - tileGap * 5) / 6), Math.floor((w - 36 - tileGap * 4) / 5))
    );

    const gridW = tileSize * 5 + tileGap * 4;
    const gridH = tileSize * 6 + tileGap * 5;
    const startX = (w - gridW) / 2;
    const startY = topPad + Math.max(0, (gridAvailH - gridH) / 2);

    const shakeOffset = this.shakeTimer > 0 ? Math.sin(this.shakeTimer * 48) * 7 : 0;

    for (let r = 0; r < 6; r++) {
      const rowOffsetX = r === this.currentRow ? shakeOffset : 0;
      for (let c = 0; c < 5; c++) {
        const tx = startX + c * (tileSize + tileGap) + rowOffsetX;
        const ty = startY + r * (tileSize + tileGap);
        const st = this.states[r][c];
        const ch = this.rows[r][c];

        let fill = 'rgba(15, 23, 42, 0.85)';
        let stroke = 'rgba(148, 163, 184, 0.25)';
        let textCol = '#f8fafc';

        if (st === 'typing') {
          fill = 'rgba(30, 41, 59, 0.95)';
          stroke = '#38bdf8';
        } else if (st === 'correct') {
          fill = '#059669';
          stroke = '#34d399';
        } else if (st === 'present') {
          fill = '#d97706';
          stroke = '#fbbf24';
        } else if (st === 'absent') {
          fill = '#1e293b';
          stroke = '#334155';
          textCol = '#94a3b8';
        }

        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = st === 'typing' ? 2 : 1.5;
        ctx.beginPath();
        ctx.roundRect(tx, ty, tileSize, tileSize, 8);
        ctx.fill();
        ctx.stroke();

        if (ch) {
          ctx.fillStyle = textCol;
          ctx.font = `700 ${Math.round(tileSize * 0.52)}px "Outfit", sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText(ch, tx + tileSize / 2, ty + tileSize / 2 + 1);
        }
      }
    }

    // Status message or Next Word button
    const msgY = startY + gridH + 14;
    if (this.roundDone === 'won') {
      const bw = 200;
      const bh = 30;
      this.nextBtn = { x: (w - bw) / 2, y: msgY - 4, w: bw, h: bh };
      ctx.fillStyle = '#06b6d4';
      ctx.beginPath();
      ctx.roundRect(this.nextBtn.x, this.nextBtn.y, bw, bh, 8);
      ctx.fill();
      ctx.fillStyle = '#04121d';
      ctx.font = '700 12px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('NEXT WORD (ENTER)', w / 2, this.nextBtn.y + bh / 2);
    } else if (this.message) {
      ctx.fillStyle = '#e2e8f0';
      ctx.font = '600 13px "Plus Jakarta Sans", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText(this.message, w / 2, msgY + 8);
    }

    // On-screen QWERTY Keyboard
    this.keyBoxes = [];
    const kbTop = h - kbAreaH - 8;
    const rowGap = 6;
    const keyH = Math.max(30, Math.floor((kbAreaH - rowGap * 2) / 3));
    const maxKbW = Math.min(w - 16, 540);
    const keyGap = 5;

    KEY_ROWS.forEach((row, rIdx) => {
      const totalUnits = row.reduce((acc, k) => acc + (k.length > 1 ? 1.55 : 1), 0);
      const unitW = (maxKbW - keyGap * (row.length - 1)) / totalUnits;
      const rowW = totalUnits * unitW + keyGap * (row.length - 1);
      let cursorX = (w - rowW) / 2;
      const ky = kbTop + rIdx * (keyH + rowGap);

      for (const k of row) {
        const kw = (k.length > 1 ? 1.55 : 1) * unitW;
        const ks = this.keyStates[k] || 'empty';
        let fill = 'rgba(30, 41, 59, 0.9)';
        let stroke = 'rgba(148, 163, 184, 0.2)';
        let col = '#f1f5f9';

        if (ks === 'correct') {
          fill = '#059669';
          stroke = '#34d399';
        } else if (ks === 'present') {
          fill = '#d97706';
          stroke = '#fbbf24';
        } else if (ks === 'absent') {
          fill = '#0f172a';
          stroke = 'rgba(51, 65, 85, 0.6)';
          col = '#64748b';
        } else if (k === 'ENTER') {
          fill = 'rgba(6, 182, 212, 0.28)';
          stroke = 'rgba(34, 211, 238, 0.6)';
          col = '#67e8f9';
        }

        ctx.fillStyle = fill;
        ctx.strokeStyle = stroke;
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.roundRect(cursorX, ky, kw, keyH, 6);
        ctx.fill();
        ctx.stroke();

        ctx.fillStyle = col;
        ctx.font = `700 ${k.length > 1 ? 10 : Math.min(14, Math.floor(keyH * 0.42))}px "Plus Jakarta Sans", sans-serif`;
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(k === 'DEL' ? '⌫' : k, cursorX + kw / 2, ky + keyH / 2 + 1);

        this.keyBoxes.push({ key: k, x: cursorX, y: ky, w: kw, h: keyH });
        cursorX += kw + keyGap;
      }
    });
  }
}
