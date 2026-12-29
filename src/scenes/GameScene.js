// =====================================================================
// GameScene.js — ESCENA DE JUEGO (PROTOTIPO FASE 1B)
// ---------------------------------------------------------------------
// Contiene: fondo con parallax, nave, disparo automático, enemigos,
// balas enemigas, colisiones, escudo, vidas, puntuación, efectos
// básicos y pantalla de fin de partida.
// Los números de equilibrio están en config/gameConfig.js.
// =====================================================================
import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, GAME_VERSION, PLAYER, ENEMY, POOLS } from '../config/gameConfig.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  // -------------------------------------------------------------------
  // create(): se ejecuta una vez al empezar (y en cada reinicio)
  // -------------------------------------------------------------------
  create() {
    // Estado de la partida
    this.score = 0;
    this.lives = PLAYER.lives;
    this.shield = PLAYER.shieldMax;
    this.isGameOver = false;
    this.invulnerableUntil = 0;   // Momento (ms) hasta el que la nave no recibe daño
    this.lastHitTime = 0;         // Último impacto recibido (para recargar escudo)

    this.createTextures();
    this.createBackground();
    this.createPlayer();
    this.createPools();
    this.createEffects();
    this.createInput();
    this.createHud();
    this.createCollisions();
    this.createTimers();
  }

  // -------------------------------------------------------------------
  // TEXTURAS: dibujamos los gráficos con código (estilo neón propio).
  // Así no dependemos de imágenes con licencia.
  // -------------------------------------------------------------------
  createTextures() {
    // Si ya existen (al reiniciar la escena), no se vuelven a crear
    if (this.textures.exists('ship')) return;

    const g = this.make.graphics({ x: 0, y: 0 }, false);

    // Nave del jugador: triángulo cian con halo
    g.lineStyle(8, 0x00e5ff, 0.25);
    g.strokeTriangle(32, 4, 6, 68, 58, 68);
    g.fillStyle(0x0a2a3a, 1);
    g.fillTriangle(32, 4, 6, 68, 58, 68);
    g.lineStyle(3, 0x7ff6ff, 1);
    g.strokeTriangle(32, 4, 6, 68, 58, 68);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(32, 40, 5);               // Cabina
    g.generateTexture('ship', 64, 72);
    g.clear();

    // Bala del jugador: barra amarilla
    g.fillStyle(0xfff36b, 1);
    g.fillRect(0, 0, 6, 22);
    g.generateTexture('bullet', 6, 22);
    g.clear();

    // Enemigo: rombo naranja con borde
    g.fillStyle(0x3a1408, 1);
    g.fillPoints([{ x: 28, y: 52 }, { x: 0, y: 14 }, { x: 28, y: 0 }, { x: 56, y: 14 }], true);
    g.lineStyle(3, 0xff7a2e, 1);
    g.strokePoints([{ x: 28, y: 52 }, { x: 0, y: 14 }, { x: 28, y: 0 }, { x: 56, y: 14 }], true);
    g.generateTexture('enemy', 56, 54);
    g.clear();

    // Bala enemiga: círculo rosa muy visible (contraste alto, decisión del GDD)
    g.fillStyle(0xff2d95, 1);
    g.fillCircle(8, 8, 8);
    g.fillStyle(0xffffff, 1);
    g.fillCircle(8, 8, 3);
    g.generateTexture('enemyBullet', 16, 16);
    g.clear();

    // Partícula para explosiones
    g.fillStyle(0xffffff, 1);
    g.fillCircle(4, 4, 4);
    g.generateTexture('particle', 8, 8);
    g.clear();

    // Dos capas de estrellas para el parallax (lejanas y cercanas)
    this.makeStarTexture(g, 'starsFar', 90, 1, 0.5);
    this.makeStarTexture(g, 'starsNear', 40, 2, 0.9);

    g.destroy();
  }

  // Crea una textura de estrellas aleatorias del tamaño de la pantalla
  makeStarTexture(g, key, count, size, alpha) {
    g.clear();
    for (let i = 0; i < count; i++) {
      g.fillStyle(0xffffff, Phaser.Math.FloatBetween(alpha * 0.5, alpha));
      g.fillRect(Phaser.Math.Between(0, GAME_WIDTH), Phaser.Math.Between(0, GAME_HEIGHT), size, size);
    }
    g.generateTexture(key, GAME_WIDTH, GAME_HEIGHT);
  }

  // -------------------------------------------------------------------
  // FONDO: dos capas que bajan a distinta velocidad (efecto profundidad)
  // -------------------------------------------------------------------
  createBackground() {
    this.bgFar = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'starsFar').setOrigin(0);
    this.bgNear = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'starsNear').setOrigin(0);
  }

  // -------------------------------------------------------------------
  // NAVE DEL JUGADOR
  // -------------------------------------------------------------------
  createPlayer() {
    this.player = this.physics.add.image(GAME_WIDTH / 2, GAME_HEIGHT - 180, 'ship');
    this.player.setCollideWorldBounds(true);     // No puede salir de la pantalla
    this.player.body.setSize(36, 48);            // Caja de colisión algo menor que el dibujo (más justo)
    this.player.setDepth(10);
  }

  // -------------------------------------------------------------------
  // POOLS: grupos de objetos reutilizables
  // -------------------------------------------------------------------
  createPools() {
    this.playerBullets = this.physics.add.group({ defaultKey: 'bullet', maxSize: POOLS.playerBullets });
    this.enemies = this.physics.add.group({ defaultKey: 'enemy', maxSize: POOLS.enemies });
    this.enemyBullets = this.physics.add.group({ defaultKey: 'enemyBullet', maxSize: POOLS.enemyBullets });
  }

  // -------------------------------------------------------------------
  // EFECTOS: emisor de partículas para explosiones
  // -------------------------------------------------------------------
  createEffects() {
    this.explosionEmitter = this.add.particles(0, 0, 'particle', {
      speed: { min: 80, max: 320 },
      lifespan: 450,
      scale: { start: 1.2, end: 0 },
      tint: [0xff7a2e, 0xfff36b, 0xffffff],
      blendMode: 'ADD',        // Suma de colores = brillo tipo neón
      emitting: false          // Solo emite cuando llamamos a explode()
    });
    this.explosionEmitter.setDepth(20);
  }

  // -------------------------------------------------------------------
  // CONTROLES
  //   PC: flechas o WASD. Móvil: arrastre relativo.
  //   El disparo es automático (decisión D4 del GDD).
  // -------------------------------------------------------------------
  createInput() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE');

    // Arrastre relativo: guardamos dónde empezó el dedo y dónde estaba la nave
    this.dragStart = null;

    this.input.on('pointerdown', (pointer) => {
      if (this.isGameOver) {
        this.scene.restart();          // En fin de partida, tocar = reintentar
        return;
      }
      this.dragStart = { px: pointer.x, py: pointer.y, sx: this.player.x, sy: this.player.y };
    });

    this.input.on('pointermove', (pointer) => {
      if (!this.dragStart || !pointer.isDown || this.isGameOver) return;
      // Nueva posición = posición inicial de la nave + lo que se ha movido el dedo
      const x = this.dragStart.sx + (pointer.x - this.dragStart.px) * PLAYER.dragFactor;
      const y = this.dragStart.sy + (pointer.y - this.dragStart.py) * PLAYER.dragFactor;
      const halfW = this.player.displayWidth / 2;
      const halfH = this.player.displayHeight / 2;
      // reset() mueve el cuerpo físico y la imagen juntos, sin "saltos"
      this.player.body.reset(
        Phaser.Math.Clamp(x, halfW, GAME_WIDTH - halfW),
        Phaser.Math.Clamp(y, halfH, GAME_HEIGHT - halfH)
      );
    });

    this.input.on('pointerup', () => { this.dragStart = null; });

    // En PC, Espacio también reinicia tras el fin de partida
    this.keys.SPACE.on('down', () => { if (this.isGameOver) this.scene.restart(); });
  }

  // -------------------------------------------------------------------
  // HUD: textos fijos en pantalla (en catalán; los idiomas llegan en la Fase 2)
  // -------------------------------------------------------------------
  createHud() {
    const style = { fontFamily: 'Arial', fontSize: '30px', color: '#ffffff' };
    this.scoreText = this.add.text(20, 20, '', style).setDepth(30);
    this.livesText = this.add.text(GAME_WIDTH - 20, 20, '', style).setOrigin(1, 0).setDepth(30);
    this.shieldText = this.add.text(GAME_WIDTH - 20, 60, '', { ...style, color: '#7ff6ff' }).setOrigin(1, 0).setDepth(30);
    this.add.text(GAME_WIDTH - 10, GAME_HEIGHT - 10, `Planetrum ${GAME_VERSION}`,
      { fontFamily: 'Arial', fontSize: '20px', color: '#888888' }).setOrigin(1, 1).setDepth(30);
    this.updateHud();
  }

  updateHud() {
    this.scoreText.setText(`Punts: ${this.score}`);
    this.livesText.setText(`Vides: ${this.lives}`);
    this.shieldText.setText(`Escut: ${'■'.repeat(this.shield)}${'□'.repeat(PLAYER.shieldMax - this.shield)}`);
  }

  // -------------------------------------------------------------------
  // COLISIONES (overlap = se tocan, sin rebote)
  // -------------------------------------------------------------------
  createCollisions() {
    this.physics.add.overlap(this.playerBullets, this.enemies, this.onBulletHitsEnemy, null, this);
    this.physics.add.overlap(this.player, this.enemies, this.onPlayerHitByEnemy, null, this);
    this.physics.add.overlap(this.player, this.enemyBullets, this.onPlayerHitByBullet, null, this);
  }

  // -------------------------------------------------------------------
  // TEMPORIZADORES: disparo automático y aparición de enemigos
  // -------------------------------------------------------------------
  createTimers() {
    this.time.addEvent({ delay: PLAYER.fireRateMs, loop: true, callback: this.firePlayerBullet, callbackScope: this });
    this.time.addEvent({ delay: ENEMY.spawnEveryMs, loop: true, callback: this.spawnEnemy, callbackScope: this });
  }

  firePlayerBullet() {
    if (this.isGameOver) return;
    const b = this.playerBullets.get(this.player.x, this.player.y - 40);
    if (!b) return;                                  // Pool lleno: se omite un disparo
    b.enableBody(true, this.player.x, this.player.y - 40, true, true);
    b.body.setVelocity(0, -PLAYER.bulletSpeed);
  }

  spawnEnemy() {
    if (this.isGameOver) return;
    const x = Phaser.Math.Between(40, GAME_WIDTH - 40);
    const e = this.enemies.get(x, -40);
    if (!e) return;
    e.enableBody(true, x, -40, true, true);
    e.clearTint();
    e.setData('hp', ENEMY.hp);
    e.setData('nextFire', this.time.now + Phaser.Math.Between(ENEMY.fireEveryMinMs, ENEMY.fireEveryMaxMs));
    e.body.setVelocity(0, Phaser.Math.Between(ENEMY.speedMin, ENEMY.speedMax));
  }

  // El enemigo dispara apuntando a la posición actual de la nave
  fireEnemyBullet(enemy) {
    const b = this.enemyBullets.get(enemy.x, enemy.y + 20);
    if (!b) return;
    b.enableBody(true, enemy.x, enemy.y + 20, true, true);
    const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y);
    this.physics.velocityFromRotation(angle, ENEMY.bulletSpeed, b.body.velocity);
  }

  // -------------------------------------------------------------------
  // RESPUESTAS A LAS COLISIONES
  // -------------------------------------------------------------------
  onBulletHitsEnemy(bullet, enemy) {
    bullet.disableBody(true, true);                  // La bala vuelve al pool
    const hp = enemy.getData('hp') - 1;
    enemy.setData('hp', hp);

    if (hp > 0) {
      // Parpadeo blanco breve al recibir daño
      enemy.setTintFill(0xffffff);
      this.time.delayedCall(60, () => enemy.clearTint());
      return;
    }
    // Destruido: explosión, pequeña sacudida y puntos
    this.explosionEmitter.explode(18, enemy.x, enemy.y);
    this.cameras.main.shake(80, 0.004);
    enemy.disableBody(true, true);
    this.score += ENEMY.score;
    this.updateHud();
  }

  onPlayerHitByEnemy(player, enemy) {
    if (this.time.now < this.invulnerableUntil) return;
    this.explosionEmitter.explode(18, enemy.x, enemy.y);
    enemy.disableBody(true, true);
    this.damagePlayer();
  }

  onPlayerHitByBullet(player, bullet) {
    if (this.time.now < this.invulnerableUntil) return;
    bullet.disableBody(true, true);
    this.damagePlayer();
  }

  // Regla (GDD 2.4): cada impacto resta 1 punto de escudo.
  // Con el escudo a 0 se pierde 1 vida y el escudo se recarga entero.
  damagePlayer() {
    if (this.isGameOver) return;
    this.shield -= 1;
    this.lastHitTime = this.time.now;
    this.cameras.main.shake(150, 0.01);
    this.cameras.main.flash(120, 255, 60, 60);       // Destello rojizo

    if (this.shield <= 0) {
      this.lives -= 1;
      this.explosionEmitter.explode(30, this.player.x, this.player.y);
      if (this.lives <= 0) {
        this.shield = 0;
        this.updateHud();
        this.gameOver();
        return;
      }
      this.shield = PLAYER.shieldMax;
    }
    this.updateHud();
    this.startInvulnerability();
  }

  // Parpadeo de la nave durante la invulnerabilidad
  startInvulnerability() {
    this.invulnerableUntil = this.time.now + PLAYER.invulnerableMs;
    this.tweens.add({
      targets: this.player,
      alpha: 0.25,
      duration: 100,
      yoyo: true,
      repeat: Math.floor(PLAYER.invulnerableMs / 200) - 1,
      onComplete: () => this.player.setAlpha(1)
    });
  }

  gameOver() {
    this.isGameOver = true;
    this.player.disableBody(true, true);
    this.physics.pause();                            // Congela enemigos y balas
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.6).setOrigin(0).setDepth(40);
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 - 60, 'FI DE LA PARTIDA',
      { fontFamily: 'Arial', fontSize: '56px', color: '#ff2d95', fontStyle: 'bold' }).setOrigin(0.5).setDepth(41);
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 20, `Punts: ${this.score}`,
      { fontFamily: 'Arial', fontSize: '36px', color: '#ffffff' }).setOrigin(0.5).setDepth(41);
    this.add.text(GAME_WIDTH / 2, GAME_HEIGHT / 2 + 100, 'Toca la pantalla o prem Espai',
      { fontFamily: 'Arial', fontSize: '28px', color: '#aaaaaa' }).setOrigin(0.5).setDepth(41);
  }

  // -------------------------------------------------------------------
  // update(): se ejecuta en cada fotograma (unas 60 veces por segundo)
  // -------------------------------------------------------------------
  update(time, delta) {
    // Parallax: la capa cercana baja más rápido que la lejana
    this.bgFar.tilePositionY -= 0.06 * delta;
    this.bgNear.tilePositionY -= 0.18 * delta;

    if (this.isGameOver) return;

    this.handleKeyboard();
    this.regenerateShield(time);
    this.updateEnemies(time);
    this.recycleOffscreen();
  }

  handleKeyboard() {
    // Si se está arrastrando con el dedo o el ratón, el teclado no actúa
    if (this.dragStart) { this.player.body.setVelocity(0, 0); return; }
    let vx = 0;
    let vy = 0;
    if (this.cursors.left.isDown || this.keys.A.isDown) vx -= 1;
    if (this.cursors.right.isDown || this.keys.D.isDown) vx += 1;
    if (this.cursors.up.isDown || this.keys.W.isDown) vy -= 1;
    if (this.cursors.down.isDown || this.keys.S.isDown) vy += 1;
    // Normalizamos para que en diagonal no vaya más rápido (8 direcciones)
    const len = Math.hypot(vx, vy) || 1;
    this.player.body.setVelocity((vx / len) * PLAYER.speed, (vy / len) * PLAYER.speed);
  }

  regenerateShield(time) {
    if (this.shield < PLAYER.shieldMax && time - this.lastHitTime > PLAYER.shieldRegenMs) {
      this.shield += 1;
      this.lastHitTime = time;                       // Cuenta de nuevo para el siguiente punto
      this.updateHud();
    }
  }

  updateEnemies(time) {
    this.enemies.children.each((e) => {
      if (e.active && time > e.getData('nextFire') && e.y > 0 && e.y < GAME_HEIGHT * 0.7) {
        this.fireEnemyBullet(e);
        e.setData('nextFire', time + Phaser.Math.Between(ENEMY.fireEveryMinMs, ENEMY.fireEveryMaxMs));
      }
    });
  }

  // Los objetos que salen de la pantalla vuelven al pool
  recycleOffscreen() {
    const m = 60;
    const out = (o) => o.y < -m || o.y > GAME_HEIGHT + m || o.x < -m || o.x > GAME_WIDTH + m;
    this.playerBullets.children.each((b) => { if (b.active && out(b)) b.disableBody(true, true); });
    this.enemies.children.each((e) => { if (e.active && e.y > GAME_HEIGHT + m) e.disableBody(true, true); });
    this.enemyBullets.children.each((b) => { if (b.active && out(b)) b.disableBody(true, true); });
  }
}
