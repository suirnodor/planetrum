// =====================================================================
// GameScene.js — ESCENA DE JUEGO (PROTOTIPO FASE 1B)
// ---------------------------------------------------------------------
// Contiene: fondo con parallax, nave, disparo automático, enemigos,
// balas enemigas, colisiones, escudo, vidas, puntuación, efectos
// básicos y pantalla de fin de partida.
// Los números de equilibrio están en config/gameConfig.js.
// =====================================================================
import Phaser from 'phaser';
import { MERCURY_LEVELS } from '../levels/mercurio.js';
import { GAME_WIDTH, GAME_HEIGHT, GAME_VERSION, PLAYER, ENEMY, POOLS, ENEMY_TYPES } from '../config/gameConfig.js';

export default class GameScene extends Phaser.Scene {
  constructor() {
    super('GameScene');
  }

  // Carga las naves aprobadas antes de crear la escena.
  preload() {
    this.load.image('shipPlayer', 'assets/shipPlayer.png');
    this.load.image('shipCaza', 'assets/shipCaza.png');
    // Nuevas naves enemigas. Los PNG ya estan en public/assets.
    this.load.image('shipWave', 'assets/shipWave.png');
    this.load.image('shipHeavy', 'assets/shipHeavy.png');
    // B5: fondo original de Mercurio. Se carga desde public/assets.
    this.load.image('mercuryBackground', 'assets/mercuryBackground.png');
  }

  // -------------------------------------------------------------------
  // create(): se ejecuta una vez al empezar (y en cada reinicio)
  // -------------------------------------------------------------------
  // El nivel se recibe al reiniciar o avanzar desde la pantalla de victoria.
  init(data) {
    this.levelNumber = Math.min(4, Math.max(1, Number(data?.level) || 1));
    this.level = MERCURY_LEVELS[this.levelNumber - 1];
    // La puntuacion y las vidas viajan entre niveles, salvo partida nueva.
    this.carriedScore = Math.max(0, Number(data?.score) || 0);
    this.carriedLives = Number.isFinite(data?.lives) ? data.lives : PLAYER.lives;
    this.debugRun = Boolean(data?.debug);
  }

  create() {
    // Estado de la partida
    this.score = this.carriedScore;
    this.levelStartScore = this.score;
    this.lives = this.carriedLives;
    this.shield = PLAYER.shieldMax;
    this.isGameOver = false;
    this.isVictory = false;
    this.finalWaveStarted = false;
    this.levelSpawnsComplete = false;
    this.bossDefeated = false;
    this.levelStartedAt = this.time.now;
    this.invulnerableUntil = 0;   // Momento (ms) hasta el que la nave no recibe daño
    this.isRespawning = false;    // Evita disparar o mover durante la explosion
    this.shieldImpactUntil = 0; // Hasta cuando dura el destello del escudo

    this.createTextures();
    this.createBackground();
    this.createPlayer();
    this.createShieldField();
    this.events.on(Phaser.Scenes.Events.POST_UPDATE, this.alignShield, this);
    this.createPools();
    this.createEffects();
    this.createInput();
    this.createHud();
    this.createCollisions();
    this.createTimers();
    this.startLevelWaves();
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
    g.fillRect(0, 0, 12, 26);
    g.fillStyle(0xffffff, 0.85);
    g.fillRect(4, 2, 4, 21);
    g.generateTexture('bullet', 12, 26);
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
    // Power-up verde: simbolo circular con cruz de energia.
    g.fillStyle(0x064b32, 1); g.fillCircle(20, 20, 19);
    g.lineStyle(4, 0x54ff9b, 1); g.strokeCircle(20, 20, 17);
    g.fillStyle(0xcaffdc, 1); g.fillRect(17, 8, 6, 24); g.fillRect(8, 17, 24, 6);
    g.generateTexture('shieldPowerup', 40, 40);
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
    // El planeta es una imagen decorativa fija, no un obstaculo.
    // El fondo queda detras de todas las balas, naves y efectos.
    // B5: movimiento lento del escenario, sin repetir ni perder el planeta.
    // La imagen se extiende mas alla de los bordes para que no aparezcan huecos.
    // Es una prueba visual; la futura fase de niveles sincronizara la parada
    // con la ultima oleada o el jefe, sin depender de la posicion del fondo.
    const mercuryStartY = GAME_HEIGHT / 2 - 120;
    this.mercuryBackground = this.add.image(GAME_WIDTH / 2, mercuryStartY, 'mercuryBackground');
    this.mercuryBackground.setDisplaySize(GAME_WIDTH, GAME_HEIGHT + 240).setDepth(-20);
    this.tweens.add({
      targets: this.mercuryBackground,
      y: mercuryStartY + 180, // 180 pixeles de avance y despues se detiene
      duration: 150000,       // 2 min 30 s, sin bucle ni repeticion
      ease: 'Linear'
    });

    // Dos capas de estrellas independientes aportan movimiento y profundidad.
    // Opacidad reducida para que los proyectiles rosas se distingan bien.
    this.bgFar = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'starsFar')
      .setOrigin(0).setAlpha(0.35).setDepth(-15);
    this.bgNear = this.add.tileSprite(0, 0, GAME_WIDTH, GAME_HEIGHT, 'starsNear')
      .setOrigin(0).setAlpha(0.50).setDepth(-10);

    // Bordes visibles de la zona jugable. No cambian las colisiones.
    this.add.rectangle(3, GAME_HEIGHT / 2, 6, GAME_HEIGHT, 0x39cce8, 0.75).setDepth(5);
    this.add.rectangle(GAME_WIDTH - 3, GAME_HEIGHT / 2, 6, GAME_HEIGHT, 0x39cce8, 0.75).setDepth(5);
  }

  // -------------------------------------------------------------------
  // NAVE DEL JUGADOR
  // -------------------------------------------------------------------
  createPlayer() {
    this.player = this.physics.add.image(GAME_WIDTH / 2, GAME_HEIGHT - 180, 'shipPlayer');
    this.player.setDisplaySize(100, 105);
    this.player.setCollideWorldBounds(true);     // No puede salir de la pantalla
    this.player.body.setSize(this.player.width * 0.66, this.player.height * 0.72);            // Caja de colisión algo menor que el dibujo (más justo)
    this.player.setDepth(10);
  }

  // -------------------------------------------------------------------
  // POOLS: grupos de objetos reutilizables
  // -------------------------------------------------------------------
  // El escudo es una capa visual independiente que sigue la nave.
  // El color se actualiza con cada impacto o recogida de energia.
  createShieldField() {
    this.shieldField = this.add.graphics().setDepth(11);
    this.shieldField.setPosition(this.player.x, this.player.y);
    this.updateShieldField();
  }

  // Actualiza solo el dibujo, no la posicion. Esto evita el retraso visual.
  // El escudo tiene tres estados: azul, ambar y rojo.
  updateShieldField() {
    if (!this.shieldField) return;
    this.shieldField.clear();
    if (this.shield <= 0 || this.isRespawning || this.isGameOver) return;
    const color = this.shield === 3 ? 0x38ddff : this.shield === 2 ? 0xffc54a : 0xff405a;
    // Pelicula translucida dentro del campo: el jugador percibe su volumen.
    const impactRemaining = Math.max(0, this.shieldImpactUntil - this.time.now);
    const impact = Math.min(1, impactRemaining / 280);
    // La invulnerabilidad se comunica con una pulsacion del campo,
    // no haciendo desaparecer la nave. Ritmo: unas 3 pulsaciones/segundo.
    const protectedNow = this.time.now < this.invulnerableUntil;
    const pulse = protectedNow ? (0.5 + 0.5 * Math.sin(this.time.now * 0.019)) : 0;
    this.shieldField.fillStyle(color, 0.07 + impact * 0.28 + pulse * 0.17);
    this.shieldField.fillEllipse(0, 0, 114, 118);
    this.shieldField.lineStyle(this.shield === 1 ? 5 : 3, color, 0.78);
    this.shieldField.strokeEllipse(0, 0, 118, 122);
    this.shieldField.lineStyle(12, color, 0.16);
    this.shieldField.strokeEllipse(0, 0, 126, 130);
    if (impact > 0) {
      // Onda expansiva: representa el punto de impacto sobre la membrana.
      const radiusFactor = 1 - impact;
      this.shieldField.lineStyle(3, 0xffffff, impact * 0.75);
      this.shieldField.strokeEllipse(0, 0, 55 + radiusFactor * 64, 60 + radiusFactor * 64);
    }
    if (impact > 0) {
      // Destello blanco breve al recibir un proyectil enemigo.
      this.shieldField.lineStyle(5, 0xffffff, impact * 0.85);
      this.shieldField.strokeEllipse(0, 0, 119, 123);
    }
  }

  // Phaser mueve los cuerpos fisicos durante el fotograma. Este evento
  // actualiza la posicion visual del escudo DESPUES de la simulacion.
  alignShield() {
    if (!this.shieldField || !this.player) return;
    this.shieldField.setPosition(this.player.x, this.player.y);
    this.shieldField.setVisible(!this.isRespawning && !this.isGameOver && this.shield > 0);
  }

  createPools() {
    this.playerBullets = this.physics.add.group({ defaultKey: 'bullet', maxSize: POOLS.playerBullets });
    this.enemies = this.physics.add.group({ defaultKey: 'shipCaza', maxSize: POOLS.enemies });
    this.enemyBullets = this.physics.add.group({ defaultKey: 'enemyBullet', maxSize: POOLS.enemyBullets });
    this.shieldPowerups = this.physics.add.group({ defaultKey: 'shieldPowerup', maxSize: POOLS.shieldPowerups });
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

    // B4: estela de motor de bajo coste. Sigue la nave, sin crear objetos
    // manualmente en cada fotograma. Limite aproximado: 15 particulas activas.
    this.engineTrail = this.add.particles(0, 0, 'particle', {
      follow: this.player,
      followOffset: { x: 0, y: 43 },
      speedX: { min: -24, max: 24 },
      speedY: { min: 85, max: 150 },
      lifespan: 480,
      frequency: 75,
      scale: { start: 0.9, end: 0 },
      alpha: { start: 0.8, end: 0 },
      tint: [0x21e6ff, 0x82ffff, 0x247bff],
      blendMode: 'ADD'
    });
    this.engineTrail.setDepth(9);
  }

  // B4: explosiones mas visibles. El destello desaparece solo.
  // No modifica dano, puntos ni colisiones.
  explodeAt(x, y, particles = 18) {
    this.explosionEmitter.explode(Math.min(particles, 35), x, y);
    const flash = this.add.circle(x, y, 13, 0xffd78a, 0.85).setDepth(21);
    this.tweens.add({
      targets: flash, scale: 3.3, alpha: 0, duration: 180,
      onComplete: () => flash.destroy()
    });
  }

  // -------------------------------------------------------------------
  // CONTROLES
  //   PC: flechas o WASD. Móvil: arrastre relativo.
  //   El disparo es automático (decisión D4 del GDD).
  // -------------------------------------------------------------------
  createInput() {
    this.cursors = this.input.keyboard.createCursorKeys();
    this.keys = this.input.keyboard.addKeys('W,A,S,D,SPACE');
    // Selector de depuracion para probar los cuatro niveles sin esperar.
    // Teclas 1-4, no se mostrara en la interfaz publica definitiva.
    this.input.keyboard.on('keydown', (event) => {
      if (['Digit1','Digit2','Digit3','Digit4'].includes(event.code)) {
        this.scene.restart({ level: Number(event.code.slice(-1)), debug: true });
      }
    });

    // Arrastre relativo: guardamos dónde empezó el dedo y dónde estaba la nave
    this.dragStart = null;

    this.input.on('pointerdown', (pointer) => {
      if (this.isGameOver || this.isVictory) {
        this.advanceLevel();          // En fin de partida, tocar = reintentar
        return;
      }
      this.dragStart = { px: pointer.x, py: pointer.y, sx: this.player.x, sy: this.player.y };
    });

    this.input.on('pointermove', (pointer) => {
      if (!this.dragStart || !pointer.isDown || this.isGameOver || this.isRespawning) return;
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
    this.keys.SPACE.on('down', () => { if (this.isGameOver || this.isVictory) this.advanceLevel(); });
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
    this.levelText = this.add.text(GAME_WIDTH / 2, 20,
      `MERCURI ${this.levelNumber}/4`,
      { fontFamily: 'Arial', fontSize: '24px', color: '#ffd29a' })
      .setOrigin(0.5, 0).setDepth(30);
    this.bossHealthText = this.add.text(GAME_WIDTH / 2, 95, '',
      { fontFamily: 'Arial', fontSize: '25px', color: '#ffb96b' })
      .setOrigin(0.5).setDepth(30);
    this.updateHud();
  }

  updateHud() {
    this.scoreText.setText(`Punts: ${this.score}`);
    this.livesText.setText(`Vides: ${this.lives}`);
    this.shieldText.setText(`Escut: ${'■'.repeat(this.shield)}${'□'.repeat(PLAYER.shieldMax - this.shield)}`);
    if (this.bossHealthText) this.bossHealthText.setText(
      this.boss?.active ? `FORJA ORBITAL ${this.boss.getData('hp')}/90` : '');
  }

  // -------------------------------------------------------------------
  // COLISIONES (overlap = se tocan, sin rebote)
  // -------------------------------------------------------------------
  createCollisions() {
    this.physics.add.overlap(this.playerBullets, this.enemies, this.onBulletHitsEnemy, null, this);
    this.physics.add.overlap(this.player, this.enemies, this.onPlayerHitByEnemy, null, this);
    this.physics.add.overlap(this.player, this.enemyBullets, this.onPlayerHitByBullet, null, this);
    this.physics.add.overlap(this.player, this.shieldPowerups, this.onShieldPowerup, null, this);
  }

  // -------------------------------------------------------------------
  // TEMPORIZADORES: disparo automático y aparición de enemigos
  // -------------------------------------------------------------------
  createTimers() {
    this.time.addEvent({ delay: PLAYER.fireRateMs, loop: true, callback: this.firePlayerBullet, callbackScope: this });
  }

  // Las oleadas se programan una sola vez por nivel, desde sus datos.
  // Al finalizar el tiempo, se activa la oleada final o el jefe.
  startLevelWaves() {
    // Programacion determinista: las oleadas aparecen a tiempos concretos.
    for (const wave of this.level.waves) {
      this.time.delayedCall(wave.at * 1000, () => {
        if (this.isGameOver || this.isVictory) return;
        if (wave.final) {
          this.finalWaveStarted = true;
          // Sin aviso: la formacion final comunica el cambio de ritmo.
          this.tweens.killTweensOf(this.mercuryBackground);
        }
        wave.count && Array.from({length: wave.count}, (_, i) => {
          this.time.delayedCall(i * wave.spacing, () => {
            if (!this.isGameOver && !this.isVictory)
              this.spawnEnemy(wave.type, i, wave.count, wave.formation);
          });
        });
      });
    }
    // Los escudos aparecen en momentos definidos, no cada 22 segundos.
    for (const seconds of this.level.powerups || []) {
      this.time.delayedCall(seconds * 1000, () => {
        if (!this.isGameOver && !this.isVictory) this.spawnShieldPowerup();
      });
    }
    this.time.delayedCall(this.level.duration * 1000, () => {
      if (this.isGameOver || this.isVictory) return;
      this.levelSpawnsComplete = !this.level.boss;
      if (this.level.boss) {
        this.showLevelMessage('FORJA ORBITAL');
        this.spawnBoss();
      }
    });
  }

  showLevelMessage(message) {
    const label = this.add.text(GAME_WIDTH / 2, GAME_HEIGHT * 0.28, message,
      { fontFamily: 'Arial', fontSize: '45px', color: '#fff1b5', fontStyle: 'bold' })
      .setOrigin(0.5).setDepth(35);
    this.tweens.add({ targets: label, alpha: 0, y: label.y - 40,
      duration: 1600, onComplete: () => label.destroy() });
  }

  // Jefe provisional: utiliza el sprite pesado, aumentado y reforzado.
  // Su arte y patrones por fases se desarrollaran en C3.
  spawnBoss() {
    const boss = this.enemies.get(GAME_WIDTH / 2, -80);
    if (!boss) { this.time.delayedCall(500, () => this.spawnBoss()); return; }
    boss.enableBody(true, GAME_WIDTH / 2, 130, true, true);
    boss.setTexture('shipHeavy').setDisplaySize(260, 245);
    boss.body.setSize(boss.width * 0.6, boss.height * 0.6);
    boss.setData('kind', 'boss');
    boss.setData('hp', 90);
    boss.setData('maxHp', 90);
    this.boss = boss;
    boss.setData('nextFire', this.time.now + 700);
    boss.setData('bornAt', this.time.now);
    boss.body.setVelocity(0, 0);
  }

  victory() {
    if (this.isGameOver || this.isVictory) return;
    this.isVictory = true;
    this.physics.pause();
    // La puntuacion queda congelada durante la pantalla de victoria.
    this.finalScore = this.score;
    this.add.rectangle(0, 0, GAME_WIDTH, GAME_HEIGHT, 0x000000, 0.72).setOrigin(0).setDepth(40);
    // Celebracion visible: destellos y texto animado, sin cambiar puntuacion.
    for (let i=0; i<5; i++) this.time.delayedCall(i*130, () => {
      this.explodeAt(110+i*125, GAME_HEIGHT/2-150, 25);
    });
    const title = this.add.text(GAME_WIDTH/2, GAME_HEIGHT/2-95, 'NIVELL SUPERAT!',
      {fontFamily:'Arial',fontSize:'52px',color:'#7fffc2',fontStyle:'bold'})
      .setOrigin(0.5).setDepth(45).setScale(0.35);
    this.tweens.add({targets:title,scale:1,duration:550,ease:'Back.Out'});
    this.add.text(GAME_WIDTH/2,GAME_HEIGHT/2+5,
      `Nivell: ${this.finalScore-this.levelStartScore}   Total: ${this.finalScore}`,
      {fontFamily:'Arial',fontSize:'29px',color:'#ffffff'}).setOrigin(0.5).setDepth(45);
    // Boton tactil visible. El controlador general de pointerdown sigue funcionando.
    const button = this.add.rectangle(GAME_WIDTH/2, GAME_HEIGHT/2+120, 360, 72, 0x126b77, 0.95)
      .setStrokeStyle(3, 0x7fffc2).setDepth(45).setInteractive({useHandCursor:true});
    this.add.text(GAME_WIDTH/2, GAME_HEIGHT/2+120,
      this.levelNumber < 4 ? 'SEGÜENT NIVELL' : 'TORNAR A COMENÇAR',
      {fontFamily:'Arial',fontSize:'29px',fontStyle:'bold',color:'#ffffff'})
      .setOrigin(0.5).setDepth(46);
    this.tweens.add({targets:button,alpha:0.65,duration:550,yoyo:true,repeat:-1});
  }

  advanceLevel() {
    const next = this.isVictory ? (this.levelNumber < 4 ? this.levelNumber + 1 : 1) : this.levelNumber;
    this.scene.restart({ level: next,
      score: this.isVictory && next !== 1 ? (this.finalScore ?? this.score) : 0,
      lives: this.isVictory && next !== 1 ? this.lives : PLAYER.lives,
      debug: this.debugRun });
  }

  firePlayerBullet() {
    if (this.isGameOver || this.isVictory || this.isRespawning) return;
    const b = this.playerBullets.get(this.player.x, this.player.y - 40);
    if (!b) return;                                  // Pool lleno: se omite un disparo
    b.enableBody(true, this.player.x, this.player.y - 40, true, true);
    b.body.setVelocity(0, -PLAYER.bulletSpeed);
  }

  // Genera enemigos de tres tipos usando el pool existente.
  // Las probabilidades son provisionales y se equilibraran en Mercurio.
  spawnEnemy(forcedKind = null, index = 0, count = 1, formation = "v") {
    if (this.isGameOver || this.isVictory) return;
    const slot = count > 1 ? index / (count - 1) : 0.5;
    // Formaciones en V, ataques laterales y escalonados.
    const x = formation === 'left' ? 70 + slot * 310 :
      formation === 'right' ? GAME_WIDTH - 70 - slot * 310 :
      formation === 'stagger' ? 95 + (index % 4) * 170 :
      75 + slot * (GAME_WIDTH - 150);
    const roll = Math.random();
    const kind = forcedKind || (roll < 0.50 ? 'caza' : roll < 0.85 ? 'wave' : 'heavy');
    const spec = ENEMY_TYPES[kind];
    const e = this.enemies.get(x, -60);
    if (!e) return;
    // Al reutilizar un enemigo hay que restablecer TODAS sus propiedades.
    e.enableBody(true, x, -60, true, true);
    e.setTexture(spec.texture);
    e.setDisplaySize(spec.width, spec.height);
    e.body.setSize(e.width * 0.60, e.height * 0.60);
    e.clearTint();
    e.setData('kind', kind);
    e.setData('hp', spec.hp);
    e.setData('bornAt', this.time.now);
    e.setData('nextFire', this.time.now + Phaser.Math.Between(ENEMY.fireEveryMinMs, ENEMY.fireEveryMaxMs));
    e.body.setVelocity(0, spec.speed);
  }

  // Aparece una recarga de escudo que cae por la pantalla.
  spawnShieldPowerup() {
    if (this.isGameOver) return;
    const x = Phaser.Math.Between(50, GAME_WIDTH - 50);
    const item = this.shieldPowerups.get(x, -30);
    if (!item) return;
    item.enableBody(true, x, -30, true, true);
    item.body.setSize(40, 40);
    item.body.setVelocity(0, 145);
  }

  // Recogerlo restaura exactamente un punto, nunca mas del maximo.
  onShieldPowerup(player, item) {
    if (this.isRespawning || this.isGameOver) return;
    item.disableBody(true, true);
    if (this.shield < PLAYER.shieldMax) {
      this.shield += 1;
      this.updateHud();
      this.updateShieldField();
      this.showPickupText('+1 ESCUT');
    } else {
      this.showPickupText('ESCUT COMPLET');
    }
  }

  showPickupText(message) {
    const label = this.add.text(this.player.x, this.player.y - 70, message,
      { fontFamily: 'Arial', fontSize: '25px', color: '#9bffc4', fontStyle: 'bold' })
      .setOrigin(0.5).setDepth(32);
    this.tweens.add({ targets: label, y: label.y - 55, alpha: 0,
      duration: 750, onComplete: () => label.destroy() });
  }

  // El enemigo dispara apuntando a la posición actual de la nave
  fireEnemyBullet(enemy, angleOffset = 0) {
    const b = this.enemyBullets.get(enemy.x, enemy.y + 20);
    if (!b) return;
    b.enableBody(true, enemy.x, enemy.y + 20, true, true);
    const angle = Phaser.Math.Angle.Between(enemy.x, enemy.y, this.player.x, this.player.y) + Phaser.Math.DegToRad(angleOffset / 3);
    this.physics.velocityFromRotation(angle, ENEMY.bulletSpeed, b.body.velocity);
  }

  // -------------------------------------------------------------------
  // RESPUESTAS A LAS COLISIONES
  // -------------------------------------------------------------------
  onBulletHitsEnemy(bullet, enemy) {
    bullet.disableBody(true, true);                  // La bala vuelve al pool
    const hp = enemy.getData('hp') - 1;
    enemy.setData('hp', hp);
    this.updateHud();

    if (hp > 0) {
      // Parpadeo blanco breve al recibir daño
      enemy.setTintFill(0xffffff);
      this.time.delayedCall(60, () => enemy.clearTint());
      return;
    }
    // Destruido: explosión, pequeña sacudida y puntos
    this.explodeAt(enemy.x, enemy.y, 18);
    this.cameras.main.shake(80, 0.004);
    enemy.disableBody(true, true);
    const defeatedKind = enemy.getData('kind');
    if (!this.isVictory && !this.isGameOver) this.score += defeatedKind === 'boss' ? 3000 : ENEMY_TYPES[defeatedKind].score;
    if (defeatedKind === 'boss') {
      this.bossDefeated = true;
      this.time.delayedCall(1200, () => this.victory());
    }
    this.updateHud();
  }

  onPlayerHitByEnemy(player, enemy) {
    if (this.isRespawning || this.time.now < this.invulnerableUntil) return;
    this.explodeAt(enemy.x, enemy.y, 18);
    enemy.disableBody(true, true);
    this.damagePlayer();
  }

  onPlayerHitByBullet(player, bullet) {
    if (this.isRespawning || this.time.now < this.invulnerableUntil) return;
    bullet.disableBody(true, true);
    this.damagePlayer();
  }

  // Cada golpe quita un punto. La energia NO se regenera con el tiempo.
  damagePlayer() {
    if (this.isGameOver || this.isRespawning) return;
    this.shield = Math.max(0, this.shield - 1);
    // La membrana del escudo reacciona durante 280 ms al impacto.
    this.shieldImpactUntil = this.time.now + 280;
    this.cameras.main.shake(150, 0.01);
    this.cameras.main.flash(120, 255, 60, 60);
    this.updateHud();
    this.updateShieldField();
    if (this.shield === 0) {
      this.loseLife();
    } else {
      this.startInvulnerability(PLAYER.invulnerableMs);
    }
  }

  // Explosion, desaparicion temporal y reaparicion en posicion segura.
  loseLife() {
    this.lives -= 1;
    this.updateHud();
    this.isRespawning = true;
    this.dragStart = null;
    this.player.setVelocity(0, 0);
    this.explodeAt(this.player.x, this.player.y, 35);
    this.player.disableBody(true, true);
    this.updateShieldField();
    if (this.lives <= 0) {
      this.gameOver();
      return;
    }
    this.time.delayedCall(PLAYER.respawnMs, () => {
      if (this.isGameOver) return;
      this.shield = PLAYER.shieldMax;
      this.player.enableBody(true, GAME_WIDTH / 2, GAME_HEIGHT - 180, true, true);
      this.player.setVelocity(0, 0);
      this.player.setAlpha(1);
      this.isRespawning = false;
      this.updateHud();
      this.updateShieldField();
      this.startInvulnerability(PLAYER.respawnInvulnerableMs);
    });
  }

  // La nave permanece visible. La proteccion se indica con el escudo.
  // El tiempo de invulnerabilidad sigue siendo el mismo que antes.
  startInvulnerability(durationMs) {
    this.invulnerableUntil = this.time.now + durationMs;
    this.player.setAlpha(1);
    this.shieldPulseActive = true;
    this.updateShieldField();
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

    // Apaga la estela cuando la nave desaparece por una explosion.
    if (this.engineTrail) this.engineTrail.emitting = !this.isRespawning && !this.isGameOver;
    if (this.isGameOver || this.isVictory) return;
    if (this.levelSpawnsComplete && this.enemies.countActive(true) === 0) {
      this.victory();
      return;
    }
    if (!this.isRespawning) this.handleKeyboard();
    // Redibujo limitado al impacto o a la proteccion temporal.
    // Al terminar, restauramos el aspecto estable del escudo.
    if (this.shieldImpactUntil > 0 || this.shieldPulseActive) {
      if (time >= this.shieldImpactUntil) this.shieldImpactUntil = 0;
      if (time >= this.invulnerableUntil) this.shieldPulseActive = false;
      this.updateShieldField();
    }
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

  updateEnemies(time) {
    this.enemies.children.each((e) => {
      if (e.active && e.getData('kind') === 'boss') {
        const elapsed = time - e.getData('bornAt');
        const fast = (elapsed % 9000) < 1100;
        e.body.setVelocityX(Math.cos(elapsed / (fast ? 270 : 950)) * (fast ? 300 : 95));
        if (e.x < 150) e.body.setVelocityX(Math.abs(e.body.velocity.x));
        if (e.x > GAME_WIDTH - 150) e.body.setVelocityX(-Math.abs(e.body.velocity.x));
        if (time > e.getData('nextFire')) {
          for (const dx of [-170,-85,0,85,170]) this.fireEnemyBullet(e, dx);
          e.setData('nextFire', time + 900);
        }
        // Humo de aviso al bajar de media vida; sin imagen externa.
        if (e.getData('hp') < 45 && Math.random() < 0.10) {
          this.explosionEmitter.explode(2, e.x + Phaser.Math.Between(-65,65), e.y + 25);
        }
        return;
      }
      // Solo el ondulante cambia de direccion horizontal periodicamente.
      if (e.active && e.getData('kind') === 'wave') {
        const vx = Math.cos((time - e.getData('bornAt')) / 360) * 170;
        e.body.setVelocityX(e.x < 45 ? Math.abs(vx) : e.x > GAME_WIDTH - 45 ? -Math.abs(vx) : vx);
      }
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
    this.shieldPowerups.children.each((item) => { if (item.active && out(item)) item.disableBody(true, true); });
  }
}
