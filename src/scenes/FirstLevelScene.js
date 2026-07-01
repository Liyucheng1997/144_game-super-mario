import Phaser from 'phaser';

const TILE = 32;
const WORLD_TILES = 220;
const WORLD_WIDTH = WORLD_TILES * TILE;
const VIEW_WIDTH = 960;
const VIEW_HEIGHT = 540;
const FLOOR_Y = 13 * TILE;
const PLAYER_SPEED = 260;
const JUMP_SPEED = -730;
const ENEMY_SPEED = 62;

const LEVEL = {
  ground: [
    [0, 69],
    [72, 86],
    [89, 153],
    [157, 218]
  ],
  questionBlocks: [
    [16, 9, 'coin'],
    [20, 9, 'mushroom'],
    [21, 5, 'coin'],
    [22, 9, 'coin'],
    [23, 9, 'coin'],
    [64, 8, 'coin'],
    [78, 8, 'mushroom'],
    [94, 5, 'coin'],
    [109, 9, 'coin'],
    [110, 9, 'coin'],
    [121, 5, 'coin'],
    [129, 9, 'mushroom']
  ],
  bricks: [
    [19, 9], [21, 9], [24, 9],
    [77, 8], [79, 8], [80, 8],
    [93, 5], [95, 5], [96, 5],
    [118, 9], [119, 9], [120, 9], [122, 9],
    [128, 9], [130, 9], [131, 9]
  ],
  pipes: [
    [29, 11, 2],
    [41, 10, 3],
    [52, 9, 4],
    [138, 10, 3],
    [164, 11, 2]
  ],
  coins: [
    [8, 9], [9, 9], [10, 9],
    [34, 8], [35, 8], [36, 8],
    [73, 7], [74, 7], [75, 7],
    [101, 7], [102, 7], [103, 7],
    [173, 8], [174, 8], [175, 8]
  ],
  enemies: [
    [25, 12, 14, 30],
    [48, 12, 43, 57],
    [58, 12, 53, 67],
    [82, 12, 73, 85],
    [98, 12, 90, 107],
    [115, 12, 108, 124],
    [143, 12, 135, 152],
    [170, 12, 158, 179]
  ],
  stairs: [
    [181, 12, 1], [182, 11, 2], [183, 10, 3], [184, 9, 4],
    [186, 9, 4], [187, 10, 3], [188, 11, 2], [189, 12, 1],
    [194, 12, 1], [195, 11, 2], [196, 10, 3], [197, 9, 4],
    [198, 8, 5], [199, 7, 6], [200, 6, 7], [201, 5, 8]
  ],
  flagX: 208
};

export default class FirstLevelScene extends Phaser.Scene {
  constructor() {
    super('FirstLevelScene');
  }

  create() {
    this.state = {
      score: 0,
      coins: 0,
      time: 400,
      lives: 3,
      big: false,
      invulnerableUntil: 0,
      finished: false,
      dead: false
    };

    this.createGeneratedTextures();
    this.createWorld();
    this.createPlayer();
    this.createHud();
    this.createInput();
    this.createCollisions();

    this.cameras.main.setBounds(0, 0, WORLD_WIDTH, VIEW_HEIGHT);
    this.cameras.main.startFollow(this.player, true, 0.12, 0.08, -180, 70);
    this.physics.world.setBounds(0, 0, WORLD_WIDTH, VIEW_HEIGHT + 260);

    this.time.addEvent({
      delay: 1000,
      loop: true,
      callback: () => {
        if (!this.state.finished && !this.state.dead) {
          this.state.time = Math.max(0, this.state.time - 1);
          if (this.state.time === 0) this.killPlayer();
        }
      }
    });
  }

  update(time) {
    if (Phaser.Input.Keyboard.JustDown(this.keys.restart)) {
      this.scene.restart();
      return;
    }

    this.updatePlayer(time);
    this.updateEnemies();
    this.updateItems();
    this.updateHud();

    if (!this.state.dead && this.player.y > VIEW_HEIGHT + 100) {
      this.killPlayer();
    }
  }

  createWorld() {
    this.add.rectangle(WORLD_WIDTH / 2, VIEW_HEIGHT / 2, WORLD_WIDTH, VIEW_HEIGHT, 0x76c9ff).setScrollFactor(0.1, 0);
    this.createBackground();

    this.solids = this.physics.add.staticGroup();
    this.blockLayer = this.physics.add.staticGroup();
    this.questionBlocks = this.physics.add.staticGroup();
    this.usedBlocks = this.physics.add.staticGroup();
    this.coins = this.physics.add.group({ allowGravity: false, immovable: true });
    this.items = this.physics.add.group({ allowGravity: true, bounceX: 0 });
    this.enemies = this.physics.add.group({ allowGravity: true, bounceX: 0 });

    for (const [start, end] of LEVEL.ground) {
      for (let tx = start; tx <= end; tx += 1) {
        this.addSolidTile(tx, 13, 'groundTop');
        this.addSolidTile(tx, 14, 'groundFill');
        this.addSolidTile(tx, 15, 'groundFill');
      }
    }

    for (const [tx, ty, reward] of LEVEL.questionBlocks) {
      const block = this.questionBlocks.create(tx * TILE + TILE / 2, ty * TILE + TILE / 2, 'questionBlock');
      block.setData({ reward, used: false, tx, ty });
      block.refreshBody();
    }

    for (const [tx, ty] of LEVEL.bricks) {
      const brick = this.blockLayer.create(tx * TILE + TILE / 2, ty * TILE + TILE / 2, 'brickBlock');
      brick.setData({ tx, ty });
      brick.refreshBody();
    }

    for (const [tx, topY, height] of LEVEL.pipes) {
      this.addPipe(tx, topY, height);
    }

    for (const [tx, bottomY, height] of LEVEL.stairs) {
      for (let i = 0; i < height; i += 1) {
        this.addSolidTile(tx, bottomY - i, 'stoneBlock');
      }
    }

    for (const [tx, ty] of LEVEL.coins) {
      this.addCoin(tx, ty);
    }

    for (const [tx, ty, left, right] of LEVEL.enemies) {
      this.addEnemy(tx, ty, left, right);
    }

    this.createFlag();
  }

  createBackground() {
    const far = this.add.container(0, 0).setScrollFactor(0.25, 0);
    for (let x = 220; x < WORLD_WIDTH; x += 760) {
      far.add(this.add.image(x, 112, 'cloudLong'));
      far.add(this.add.image(x + 270, 82, 'cloudSmall'));
    }

    const hills = this.add.container(0, 0).setScrollFactor(0.45, 0);
    for (let x = 180; x < WORLD_WIDTH; x += 920) {
      hills.add(this.add.image(x, 356, 'hillTeal').setOrigin(0.5, 1));
      hills.add(this.add.image(x + 420, 388, 'bushCoral').setOrigin(0.5, 1));
      hills.add(this.add.image(x + 620, 365, 'hillGold').setOrigin(0.5, 1));
    }
  }

  createPlayer() {
    this.player = this.physics.add.sprite(3 * TILE, 11 * TILE, 'playerSmallIdle');
    this.player.setCollideWorldBounds(false);
    this.player.setDragX(1400);
    this.player.setMaxVelocity(PLAYER_SPEED, 900);
    this.player.body.setSize(22, 30).setOffset(5, 2);
    this.player.setDepth(20);
  }

  createInput() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys({
      left: Phaser.Input.Keyboard.KeyCodes.A,
      right: Phaser.Input.Keyboard.KeyCodes.D,
      jump: Phaser.Input.Keyboard.KeyCodes.W,
      restart: Phaser.Input.Keyboard.KeyCodes.R
    });
  }

  createHud() {
    this.hud = this.add.text(18, 16, '', {
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: '20px',
      fontStyle: 'bold',
      color: '#ffffff',
      stroke: '#1f2440',
      strokeThickness: 4
    }).setScrollFactor(0).setDepth(100);

    this.notice = this.add.text(VIEW_WIDTH / 2, 78, '', {
      fontFamily: 'Arial, Helvetica, sans-serif',
      fontSize: '24px',
      fontStyle: 'bold',
      color: '#ffffff',
      align: 'center',
      stroke: '#1f2440',
      strokeThickness: 5
    }).setOrigin(0.5).setScrollFactor(0).setDepth(100);
  }

  createCollisions() {
    this.physics.add.collider(this.player, this.solids);
    this.physics.add.collider(this.player, this.blockLayer, this.hitBrick, undefined, this);
    this.physics.add.collider(this.player, this.questionBlocks, this.hitQuestionBlock, undefined, this);
    this.physics.add.collider(this.enemies, this.solids);
    this.physics.add.collider(this.enemies, this.blockLayer);
    this.physics.add.collider(this.enemies, this.questionBlocks);
    this.physics.add.collider(this.items, this.solids, this.itemHitsSolid, undefined, this);
    this.physics.add.collider(this.items, this.blockLayer, this.itemHitsSolid, undefined, this);
    this.physics.add.collider(this.items, this.questionBlocks, this.itemHitsSolid, undefined, this);
    this.physics.add.overlap(this.player, this.coins, this.collectCoin, undefined, this);
    this.physics.add.overlap(this.player, this.items, this.collectItem, undefined, this);
    this.physics.add.overlap(this.player, this.enemies, this.touchEnemy, undefined, this);
    this.physics.add.overlap(this.player, this.flagSensor, this.finishLevel, undefined, this);
  }

  updatePlayer(time) {
    if (this.state.dead || this.state.finished) return;

    const movingLeft = this.cursors.left.isDown || this.keys.left.isDown;
    const movingRight = this.cursors.right.isDown || this.keys.right.isDown;
    const jumpPressed = Phaser.Input.Keyboard.JustDown(this.cursors.up)
      || Phaser.Input.Keyboard.JustDown(this.cursors.space)
      || Phaser.Input.Keyboard.JustDown(this.keys.jump);

    if (movingLeft) {
      this.player.setVelocityX(-PLAYER_SPEED);
      this.player.setFlipX(true);
    } else if (movingRight) {
      this.player.setVelocityX(PLAYER_SPEED);
      this.player.setFlipX(false);
    }

    if (jumpPressed && this.player.body.blocked.down) {
      this.player.setVelocityY(JUMP_SPEED);
      this.soundJump();
    }

    const suffix = this.state.big ? 'Big' : 'Small';
    const frame = Math.floor(time / 130) % 2;
    if (!this.player.body.blocked.down) {
      this.player.setTexture(`player${suffix}Jump`);
    } else if (Math.abs(this.player.body.velocity.x) > 20) {
      this.player.setTexture(`player${suffix}Run${frame + 1}`);
    } else {
      this.player.setTexture(`player${suffix}Idle`);
    }

    if (time < this.state.invulnerableUntil) {
      this.player.setAlpha(Math.floor(time / 90) % 2 ? 0.45 : 1);
    } else {
      this.player.setAlpha(1);
    }
  }

  updateEnemies() {
    this.enemies.children.iterate((enemy) => {
      if (!enemy || !enemy.active) return;
      if (enemy.body.blocked.left || enemy.x < enemy.getData('left')) {
        enemy.setVelocityX(ENEMY_SPEED);
      } else if (enemy.body.blocked.right || enemy.x > enemy.getData('right')) {
        enemy.setVelocityX(-ENEMY_SPEED);
      }
      enemy.setTexture(Math.floor(this.time.now / 190) % 2 ? 'enemyBug1' : 'enemyBug2');
    });
  }

  updateItems() {
    this.items.children.iterate((item) => {
      if (!item || !item.active) return;
      if (item.body.blocked.left) item.setVelocityX(95);
      if (item.body.blocked.right) item.setVelocityX(-95);
      if (item.y > VIEW_HEIGHT + 80) item.destroy();
    });
  }

  updateHud() {
    const paddedScore = String(this.state.score).padStart(6, '0');
    this.hud.setText(`星帽工匠  ${paddedScore}    星币 x${String(this.state.coins).padStart(2, '0')}    WORLD 1-1    TIME ${this.state.time}    LIFE ${this.state.lives}`);
  }

  addSolidTile(tx, ty, texture) {
    const tile = this.solids.create(tx * TILE + TILE / 2, ty * TILE + TILE / 2, texture);
    tile.refreshBody();
    return tile;
  }

  addPipe(tx, topY, height) {
    const topLeft = this.solids.create(tx * TILE + TILE / 2, topY * TILE + TILE / 2, 'pipeTopLeft');
    const topRight = this.solids.create((tx + 1) * TILE + TILE / 2, topY * TILE + TILE / 2, 'pipeTopRight');
    topLeft.refreshBody();
    topRight.refreshBody();

    for (let y = topY + 1; y < topY + height; y += 1) {
      const left = this.solids.create(tx * TILE + TILE / 2, y * TILE + TILE / 2, 'pipeLeft');
      const right = this.solids.create((tx + 1) * TILE + TILE / 2, y * TILE + TILE / 2, 'pipeRight');
      left.refreshBody();
      right.refreshBody();
    }
  }

  addCoin(tx, ty) {
    const coin = this.coins.create(tx * TILE + TILE / 2, ty * TILE + TILE / 2, 'starCoin1');
    coin.body.setCircle(10, 6, 6);
    this.tweens.add({
      targets: coin,
      y: coin.y - 5,
      duration: 700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut'
    });
  }

  addEnemy(tx, ty, left, right) {
    const enemy = this.enemies.create(tx * TILE + TILE / 2, ty * TILE + TILE / 2, 'enemyBug1');
    enemy.setVelocityX(-ENEMY_SPEED);
    enemy.setData({
      left: left * TILE + TILE / 2,
      right: right * TILE + TILE / 2
    });
    enemy.body.setSize(26, 22).setOffset(3, 8);
    enemy.setDepth(12);
  }

  createFlag() {
    const x = LEVEL.flagX * TILE;
    this.add.image(x + 16, 8 * TILE, 'flagPole').setOrigin(0.5, 0).setDepth(8);
    this.add.image(x + 54, 8 * TILE + 18, 'flagBanner').setOrigin(1, 0.5).setDepth(9);
    this.flagSensor = this.physics.add.staticImage(x + 16, 9.5 * TILE, 'flagSensor');
    this.flagSensor.setVisible(false);
    this.flagSensor.body.setSize(44, 288).setOffset(-6, -128);
    this.add.image((LEVEL.flagX + 5) * TILE, 11.4 * TILE, 'littleCastle').setOrigin(0.5, 1);
  }

  hitQuestionBlock(player, block) {
    if (player.body.touching.up && block.body.touching.down) {
      this.bumpBlock(block);
      if (!block.getData('used')) {
        const reward = block.getData('reward');
        block.setData('used', true);
        block.setTexture('usedBlock');
        if (reward === 'coin') this.spawnBlockCoin(block.x, block.y);
        if (reward === 'mushroom') this.spawnMushroom(block.x, block.y);
      }
    }
  }

  hitBrick(player, brick) {
    if (player.body.touching.up && brick.body.touching.down) {
      if (this.state.big) {
        this.spawnDebris(brick.x, brick.y);
        brick.destroy();
        this.state.score += 50;
      } else {
        this.bumpBlock(brick);
      }
    }
  }

  bumpBlock(block) {
    if (block.getData('bumping')) return;
    block.setData('bumping', true);
    this.tweens.add({
      targets: block,
      y: block.y - 9,
      duration: 70,
      yoyo: true,
      ease: 'Quad.easeOut',
      onComplete: () => {
        block.setData('bumping', false);
        block.refreshBody();
      }
    });
  }

  spawnBlockCoin(x, y) {
    const coin = this.add.image(x, y - 14, 'starCoin1').setDepth(30);
    this.tweens.add({
      targets: coin,
      y: y - 72,
      alpha: 0,
      duration: 430,
      ease: 'Cubic.easeOut',
      onComplete: () => coin.destroy()
    });
    this.collectCoinValue();
  }

  spawnMushroom(x, y) {
    const item = this.items.create(x, y - 8, 'mushroom');
    item.setData('type', 'mushroom');
    item.body.setSize(25, 26).setOffset(3, 4);
    item.setVelocityX(95);
    item.setDepth(14);
    this.tweens.add({
      targets: item,
      y: y - TILE,
      duration: 350,
      ease: 'Quad.easeOut'
    });
  }

  spawnDebris(x, y) {
    for (let i = 0; i < 4; i += 1) {
      const shard = this.physics.add.image(x + (i % 2 ? 8 : -8), y + (i > 1 ? 8 : -8), 'brickShard');
      shard.setVelocity((i % 2 ? 1 : -1) * Phaser.Math.Between(90, 170), -Phaser.Math.Between(210, 360));
      shard.setAngularVelocity(Phaser.Math.Between(-260, 260));
      shard.setDepth(30);
      this.time.delayedCall(750, () => shard.destroy());
    }
  }

  collectCoin(player, coin) {
    coin.destroy();
    this.collectCoinValue();
  }

  collectCoinValue() {
    this.state.coins += 1;
    this.state.score += 100;
    if (this.state.coins >= 100) {
      this.state.coins = 0;
      this.state.lives += 1;
    }
  }

  collectItem(player, item) {
    if (item.getData('type') === 'mushroom') {
      item.destroy();
      this.state.score += 1000;
      this.growPlayer();
    }
  }

  growPlayer() {
    if (this.state.big) return;
    this.state.big = true;
    this.player.setTexture('playerBigIdle');
    this.player.body.setSize(24, 46).setOffset(4, 2);
    this.player.y -= 16;
    this.tweens.add({
      targets: this.player,
      scaleX: 1.08,
      scaleY: 1.08,
      duration: 80,
      yoyo: true,
      repeat: 4
    });
  }

  touchEnemy(player, enemy) {
    if (!enemy.active || this.state.dead || this.state.finished) return;
    if (player.body.velocity.y > 80 && player.y < enemy.y - 5) {
      enemy.disableBody(true, false);
      enemy.setTexture('enemySquashed');
      enemy.body.setEnable(false);
      this.state.score += 200;
      player.setVelocityY(-360);
      this.time.delayedCall(280, () => enemy.destroy());
      return;
    }

    if (this.time.now < this.state.invulnerableUntil) return;
    this.hurtPlayer();
  }

  hurtPlayer() {
    if (this.state.big) {
      this.state.big = false;
      this.player.body.setSize(22, 30).setOffset(5, 2);
      this.state.invulnerableUntil = this.time.now + 1800;
      this.player.setVelocityY(-300);
      return;
    }
    this.killPlayer();
  }

  killPlayer() {
    if (this.state.dead) return;
    this.state.dead = true;
    this.state.lives = Math.max(0, this.state.lives - 1);
    this.player.setTexture('playerSmallJump');
    this.player.setVelocity(0, -520);
    this.player.body.checkCollision.none = true;
    this.notice.setText('MISS\n按 R 重开');
    this.cameras.main.shake(160, 0.008);
    this.time.delayedCall(1500, () => this.scene.restart());
  }

  finishLevel() {
    if (this.state.finished || this.state.dead) return;
    this.state.finished = true;
    this.player.setVelocity(0, 0);
    this.player.setAcceleration(0, 0);
    this.player.body.allowGravity = false;
    this.state.score += this.state.time * 5;
    this.notice.setText('COURSE CLEAR');
    this.tweens.add({
      targets: this.player,
      y: 12 * TILE,
      duration: 900,
      ease: 'Sine.easeIn',
      onComplete: () => {
        this.player.body.allowGravity = true;
        this.player.setVelocityX(120);
        this.time.delayedCall(1300, () => {
          this.notice.setText('WORLD 1-1 CLEAR\n按 R 再玩一次');
          this.player.setVelocityX(0);
        });
      }
    });
  }

  itemHitsSolid(item) {
    if (item.body.blocked.left) item.setVelocityX(95);
    if (item.body.blocked.right) item.setVelocityX(-95);
  }

  soundJump() {
    // Placeholder hook for future audio assets.
  }

  createGeneratedTextures() {
    this.createTileTexture('groundTop', ['#9b6736', '#c58b46', '#5f3d28'], true);
    this.createTileTexture('groundFill', ['#7f4f2b', '#a66b36', '#5f3d28'], false);
    this.createTileTexture('brickBlock', ['#b45b46', '#db7a55', '#70322d'], true);
    this.createTileTexture('stoneBlock', ['#6d7786', '#8793a2', '#3e4652'], true);
    this.createTileTexture('usedBlock', ['#8f7650', '#aa9367', '#5c4932'], true);
    this.createQuestionBlock();
    this.createPipeTextures();
    this.createPlayerTextures();
    this.createEnemyTextures();
    this.createCoinTexture();
    this.createMushroomTexture();
    this.createSceneryTextures();
    this.createFlagTextures();
    this.createBrickShardTexture();
  }

  createTileTexture(key, colors, topDetail) {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(Phaser.Display.Color.HexStringToColor(colors[0]).color, 1);
    g.fillRect(0, 0, TILE, TILE);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(colors[1]).color, 1);
    g.fillRect(2, 2, 28, topDetail ? 8 : 28);
    g.fillStyle(Phaser.Display.Color.HexStringToColor(colors[2]).color, 1);
    g.fillRect(0, TILE - 4, TILE, 4);
    g.fillRect(TILE - 4, 0, 4, TILE);
    for (let i = 0; i < 4; i += 1) {
      g.fillRect(Phaser.Math.Between(4, 24), Phaser.Math.Between(7, 24), 3, 3);
    }
    g.generateTexture(key, TILE, TILE);
    g.destroy();
  }

  createQuestionBlock() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xe2a43a, 1);
    g.fillRoundedRect(0, 0, TILE, TILE, 3);
    g.fillStyle(0xf7d36d, 1);
    g.fillRect(4, 4, 24, 5);
    g.fillStyle(0x80512b, 1);
    g.fillRect(0, 28, TILE, 4);
    g.fillRect(28, 0, 4, TILE);
    g.fillStyle(0x5f3522, 1);
    g.fillRect(14, 7, 5, 5);
    g.fillRect(19, 12, 4, 7);
    g.fillRect(12, 19, 6, 4);
    g.fillRect(13, 25, 5, 4);
    g.generateTexture('questionBlock', TILE, TILE);
    g.destroy();
  }

  createPipeTextures() {
    const parts = [
      ['pipeTopLeft', true, false],
      ['pipeTopRight', true, true],
      ['pipeLeft', false, false],
      ['pipeRight', false, true]
    ];
    for (const [key, top, right] of parts) {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x237b68, 1);
      g.fillRect(0, 0, TILE, TILE);
      g.fillStyle(0x39b28f, 1);
      g.fillRect(right ? 2 : 7, 0, 13, TILE);
      g.fillStyle(0x145245, 1);
      g.fillRect(right ? 0 : 28, 0, 4, TILE);
      if (top) {
        g.fillStyle(0x56d4ac, 1);
        g.fillRect(0, 0, TILE, 9);
        g.fillStyle(0x145245, 1);
        g.fillRect(0, 25, TILE, 5);
      }
      g.generateTexture(key, TILE, TILE);
      g.destroy();
    }
  }

  createPlayerTextures() {
    const makePlayer = (key, big, pose) => {
      const h = big ? 48 : 32;
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x1c2440, 1);
      g.fillRect(9, big ? 9 : 6, 16, 7);
      g.fillStyle(0xffd272, 1);
      g.fillRect(10, big ? 17 : 13, 13, 9);
      g.fillStyle(0xd5443f, 1);
      g.fillRect(7, big ? 4 : 2, 21, 8);
      g.fillStyle(0xfff1a5, 1);
      g.fillRect(20, big ? 1 : 0, 5, 5);
      g.fillStyle(0x3566b8, 1);
      g.fillRect(8, big ? 27 : 20, 18, big ? 14 : 9);
      g.fillStyle(0xffd272, 1);
      g.fillRect(5, big ? 28 : 20, 5, 8);
      g.fillRect(25, big ? 28 : 20, 5, 8);
      g.fillStyle(0x2b2f4f, 1);
      if (pose === 'run2') {
        g.fillRect(8, h - 7, 9, 5);
        g.fillRect(22, h - 10, 8, 5);
      } else if (pose === 'jump') {
        g.fillRect(7, h - 11, 8, 5);
        g.fillRect(20, h - 8, 10, 5);
      } else {
        g.fillRect(7, h - 7, 9, 5);
        g.fillRect(20, h - 7, 9, 5);
      }
      g.fillStyle(0x171717, 1);
      g.fillRect(21, big ? 19 : 15, 3, 3);
      g.generateTexture(key, 32, h);
      g.destroy();
    };

    for (const size of ['Small', 'Big']) {
      const big = size === 'Big';
      makePlayer(`player${size}Idle`, big, 'idle');
      makePlayer(`player${size}Run1`, big, 'run1');
      makePlayer(`player${size}Run2`, big, 'run2');
      makePlayer(`player${size}Jump`, big, 'jump');
    }
  }

  createEnemyTextures() {
    const makeEnemy = (key, step, squashed = false) => {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0x633727, 1);
      g.fillRoundedRect(3, squashed ? 18 : 9, 26, squashed ? 9 : 18, 5);
      g.fillStyle(0x9c6a39, 1);
      g.fillRect(7, squashed ? 20 : 11, 18, squashed ? 4 : 7);
      g.fillStyle(0x1d1520, 1);
      if (!squashed) {
        g.fillRect(9, 15, 4, 4);
        g.fillRect(20, 15, 4, 4);
      }
      g.fillStyle(0x2a1a1a, 1);
      g.fillRect(6, 27, 6, step ? 3 : 5);
      g.fillRect(20, 27, 6, step ? 5 : 3);
      g.generateTexture(key, 32, 32);
      g.destroy();
    };
    makeEnemy('enemyBug1', 0);
    makeEnemy('enemyBug2', 1);
    makeEnemy('enemySquashed', 0, true);
  }

  createCoinTexture() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xe9b93d, 1);
    g.fillCircle(16, 16, 11);
    g.fillStyle(0xffe28a, 1);
    g.fillCircle(12, 12, 4);
    g.fillStyle(0xa76520, 1);
    g.fillRect(15, 8, 3, 16);
    g.generateTexture('starCoin1', TILE, TILE);
    g.destroy();
  }

  createMushroomTexture() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0x2c7c70, 1);
    g.fillRoundedRect(3, 4, 26, 18, 7);
    g.fillStyle(0xa5f0d4, 1);
    g.fillCircle(10, 11, 4);
    g.fillCircle(22, 12, 4);
    g.fillStyle(0xffd7a0, 1);
    g.fillRect(10, 18, 12, 10);
    g.fillStyle(0x3e2b26, 1);
    g.fillRect(12, 22, 2, 2);
    g.fillRect(19, 22, 2, 2);
    g.generateTexture('mushroom', TILE, TILE);
    g.destroy();
  }

  createSceneryTextures() {
    const cloud = (key, w, h) => {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(0xffffff, 1);
      g.fillCircle(h * 0.45, h * 0.55, h * 0.28);
      g.fillCircle(h * 0.82, h * 0.38, h * 0.34);
      g.fillCircle(h * 1.28, h * 0.55, h * 0.25);
      g.fillRoundedRect(h * 0.25, h * 0.54, w - h * 0.45, h * 0.28, 9);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    cloud('cloudLong', 144, 58);
    cloud('cloudSmall', 92, 44);

    const hill = (key, color, accent, w, h) => {
      const g = this.make.graphics({ x: 0, y: 0, add: false });
      g.fillStyle(color, 1);
      g.fillEllipse(w / 2, h, w, h * 1.55);
      g.fillStyle(accent, 1);
      g.fillCircle(w * 0.36, h * 0.47, 7);
      g.fillCircle(w * 0.58, h * 0.6, 6);
      g.generateTexture(key, w, h);
      g.destroy();
    };
    hill('hillTeal', 0x56b68d, 0xd3f7d5, 270, 132);
    hill('hillGold', 0xcfa54d, 0xffe8a0, 220, 104);
    hill('bushCoral', 0xde775e, 0xffcfb1, 180, 58);
  }

  createFlagTextures() {
    const pole = this.make.graphics({ x: 0, y: 0, add: false });
    pole.fillStyle(0xf3ead1, 1);
    pole.fillRect(12, 0, 7, 224);
    pole.fillStyle(0xc9b77c, 1);
    pole.fillCircle(15.5, 4, 8);
    pole.generateTexture('flagPole', 32, 232);
    pole.destroy();

    const banner = this.make.graphics({ x: 0, y: 0, add: false });
    banner.fillStyle(0xd5443f, 1);
    banner.fillTriangle(0, 0, 62, 15, 0, 30);
    banner.fillStyle(0xffd272, 1);
    banner.fillCircle(18, 15, 6);
    banner.generateTexture('flagBanner', 64, 32);
    banner.destroy();

    const sensor = this.make.graphics({ x: 0, y: 0, add: false });
    sensor.fillStyle(0xffffff, 0.01);
    sensor.fillRect(0, 0, 16, 256);
    sensor.generateTexture('flagSensor', 16, 256);
    sensor.destroy();

    const castle = this.make.graphics({ x: 0, y: 0, add: false });
    castle.fillStyle(0x795f77, 1);
    castle.fillRect(10, 40, 116, 72);
    castle.fillRect(24, 20, 24, 28);
    castle.fillRect(88, 18, 24, 30);
    castle.fillStyle(0x4a3651, 1);
    castle.fillRect(0, 100, 136, 12);
    castle.fillRect(58, 74, 22, 38);
    castle.fillStyle(0xf0c46e, 1);
    castle.fillRect(30, 54, 12, 12);
    castle.fillRect(96, 54, 12, 12);
    castle.generateTexture('littleCastle', 136, 112);
    castle.destroy();
  }

  createBrickShardTexture() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });
    g.fillStyle(0xb45b46, 1);
    g.fillRect(0, 0, 10, 10);
    g.fillStyle(0xdb7a55, 1);
    g.fillRect(1, 1, 7, 3);
    g.generateTexture('brickShard', 10, 10);
    g.destroy();
  }
}
