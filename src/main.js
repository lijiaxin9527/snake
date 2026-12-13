import Phaser from 'phaser';

const COLS = 20, ROWS = 20, CELL = 28;
const W = COLS * CELL, H = ROWS * CELL;

class SnakeScene extends Phaser.Scene {
  constructor() { super('game'); }

  create() {
    this.over = false;
    this.score = 0;
    this.stepMs = 150;
    this.acc = 0;

    this.gfx = this.add.graphics();
    this.hud = this.add.text(10, 8, '', {
      fontSize: '16px', color: '#9be7c4', fontFamily: 'monospace'
    }).setDepth(5);

    // 方向缓冲，避免一帧内反向
    this.dir = { x: 1, y: 0 };
    this.queue = [];

    this.cursors = this.input.keyboard.createCursorKeys();
    this.wasd = this.input.keyboard.addKeys('W,A,S,D');

    // 触屏滑动
    this.touchStart = null;
    this.input.on('pointerdown', (p) => { this.touchStart = { x: p.x, y: p.y }; });
    this.input.on('pointerup', (p) => {
      if (!this.touchStart) return;
      const dx = p.x - this.touchStart.x, dy = p.y - this.touchStart.y;
      if (Math.abs(dx) < 18 && Math.abs(dy) < 18) return;
      if (Math.abs(dx) > Math.abs(dy)) this.turn(dx > 0 ? 1 : -1, 0);
      else this.turn(0, dy > 0 ? 1 : -1);
      this.touchStart = null;
    });

    this.reset();
    this.updateHud();
  }

  reset() {
    this.snake = [{ x: 9, y: 10 }, { x: 8, y: 10 }, { x: 7, y: 10 }];
    this.dir = { x: 1, y: 0 };
    this.queue = [];
    this.food = this.newFood();
    this.score = 0;
    this.stepMs = 150;
    this.over = false;
  }

  newFood() {
    for (let tries = 0; tries < 400; tries++) {
      const p = { x: Phaser.Math.Between(0, COLS - 1), y: Phaser.Math.Between(0, ROWS - 1) };
      if (!this.snake.some(s => s.x === p.x && s.y === p.y)) return p;
    }
    return { x: 0, y: 0 };
  }

  turn(x, y) {
    if (this.over) return;
    const last = this.queue.length ? this.queue[this.queue.length - 1] : this.dir;
    if (last.x === -x && last.y === -y) return;  // 禁止反向
    if (last.x === x && last.y === y) return;
    if (this.queue.length < 2) this.queue.push({ x, y });
  }

  updateHud() {
    this.hud.setText(`分数 ${this.score}　长度 ${this.snake.length}　速度 ${Math.round(1000 / this.stepMs)} 格/秒`);
  }

  gameOver() {
    this.over = true;
    this.add.rectangle(W / 2, H / 2, W, 150, 0x000000, 0.78).setDepth(10);
    this.add.text(W / 2, H / 2 - 34, '撞到了！', {
      fontSize: '30px', color: '#ff6b8a', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(11);
    this.add.text(W / 2, H / 2 + 6, `得分 ${this.score}　长度 ${this.snake.length}`, {
      fontSize: '17px', color: '#9be7c4', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(11);
    this.add.text(W / 2, H / 2 + 44, '点击重新开始', {
      fontSize: '16px', color: '#ffd166', fontFamily: 'monospace'
    }).setOrigin(0.5).setDepth(11);
    this.input.once('pointerdown', () => { this.scene.restart(); });
  }

  step() {
    if (this.queue.length) this.dir = this.queue.shift();
    const head = { x: this.snake[0].x + this.dir.x, y: this.snake[0].y + this.dir.y };

    // 撞墙
    if (head.x < 0 || head.x >= COLS || head.y < 0 || head.y >= ROWS) {
      this.gameOver(); return;
    }
    // 撞自己（尾巴即将移走的位置允许）
    const willEat = head.x === this.food.x && head.y === this.food.y;
    const body = willEat ? this.snake : this.snake.slice(0, -1);
    if (body.some(s => s.x === head.x && s.y === head.y)) {
      this.gameOver(); return;
    }

    this.snake.unshift(head);
    if (willEat) {
      this.score += 10;
      this.food = this.newFood();
      this.stepMs = Math.max(70, this.stepMs - 4);
      this.updateHud();
    } else {
      this.snake.pop();
    }
  }

  update(time, delta) {
    if (this.over) return;

    // 键盘
    const K = this.cursors, W2 = this.wasd;
    if (Phaser.Input.Keyboard.JustDown(K.left) || Phaser.Input.Keyboard.JustDown(W2.A)) this.turn(-1, 0);
    if (Phaser.Input.Keyboard.JustDown(K.right) || Phaser.Input.Keyboard.JustDown(W2.D)) this.turn(1, 0);
    if (Phaser.Input.Keyboard.JustDown(K.up) || Phaser.Input.Keyboard.JustDown(W2.W)) this.turn(0, -1);
    if (Phaser.Input.Keyboard.JustDown(K.down) || Phaser.Input.Keyboard.JustDown(W2.S)) this.turn(0, 1);

    this.acc += delta;
    while (this.acc >= this.stepMs && !this.over) {
      this.acc -= this.stepMs;
      this.step();
    }

    this.draw();
  }

  draw() {
    const g = this.gfx;
    g.clear();

    // 棋盘
    for (let y = 0; y < ROWS; y++) {
      for (let x = 0; x < COLS; x++) {
        g.fillStyle((x + y) % 2 ? 0x0b1020 : 0x0e1428, 1);
        g.fillRect(x * CELL, y * CELL, CELL, CELL);
      }
    }

    // 食物
    g.fillStyle(0xffd166, 1);
    g.fillCircle(this.food.x * CELL + CELL / 2, this.food.y * CELL + CELL / 2, CELL * 0.32);

    // 蛇
    for (let i = this.snake.length - 1; i >= 0; i--) {
      const s = this.snake[i];
      const t = i / Math.max(1, this.snake.length);
      const col = i === 0 ? 0x7dffb0 : Phaser.Display.Color.Interpolate.ColorWithColor(
        { r: 0x2f, g: 0xc4, b: 0x7e }, { r: 0x1a, g: 0x5f, b: 0x8a }, 1, t
      );
      const c = i === 0 ? 0x7dffb0
        : Phaser.Display.Color.GetColor(col.r ?? 47, col.g ?? 196, col.b ?? 126);
      g.fillStyle(c, 1);
      g.fillRoundedRect(s.x * CELL + 2, s.y * CELL + 2, CELL - 4, CELL - 4, 6);
    }
  }
}

const game = new Phaser.Game({
  type: Phaser.AUTO,
  width: W,
  height: H,
  parent: 'app',
  backgroundColor: '#06080f',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [SnakeScene]
});

window.__GAME__ = game;
