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

  preload() {
    const images = [
      'groundTop', 'groundFill', 'brickBlock', 'stoneBlock', 'usedBlock', 'questionBlock',
      'pipeTopLeft', 'pipeTopRight', 'pipeLeft', 'pipeRight',
      'playerSmallIdle', 'playerSmallRun1', 'playerSmallRun2', 'playerSmallJump',
      'playerBigIdle', 'playerBigRun1', 'playerBigRun2', 'playerBigJump',
      'enemyBug1', 'enemyBug2', 'enemySquashed',
      'starCoin1', 'mushroom', 'brickShard',
      'cloudLong', 'cloudSmall', 'hillTeal', 'hillGold', 'bushCoral',
      'flagBanner', 'littleCastle'
    ];
    for (const key of images) {
      this.load.image(key, `assets/${key}.png`);
    }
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
    // Only the flag pole and the invisible flag sensor remain procedural;
    // every other texture is a pixel-art PNG loaded in preload().
    const pole = this.make.graphics({ x: 0, y: 0, add: false });
    pole.fillStyle(0xf3ead1, 1);
    pole.fillRect(12, 0, 7, 224);
    pole.fillStyle(0xc9b77c, 1);
    pole.fillCircle(15.5, 4, 8);
    pole.generateTexture('flagPole', 32, 232);
    pole.destroy();

    const sensor = this.make.graphics({ x: 0, y: 0, add: false });
    sensor.fillStyle(0xffffff, 0.01);
    sensor.fillRect(0, 0, 16, 256);
    sensor.generateTexture('flagSensor', 16, 256);
    sensor.destroy();
  }

}
