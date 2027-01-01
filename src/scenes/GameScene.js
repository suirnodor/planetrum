// =====================================================================
// GameScene.js — PLANETRUM v0.3-C2-C1R1 (BASE C2-C1R)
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
    // C2-C1R: el menu principal vive en MenuScene, no sobre el juego.
    this.showStartMenu = false;
  }

  create() {
    // Estado de la partida
    this.score = this.carriedScore;
    this.levelStartScore = this.score;
    this.lives = this.carriedLives;
    this.shield = PLAYER.shieldMax;
    this.isGameOver = false;
    this.isVictory = false;
    this.victoryScreenReady = false; // No permitir continuar antes de la animacion.
    this.isPausedByUser = false;
    this.menuActive = false;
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
    this.createPauseInterface();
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

    // C2-C1: proyectil de plasma ovalado. Misma textura 'bullet',
    // misma cadencia, velocidad y dano; solo cambia el dibujo.
    g.fillStyle(0xff7c21, 0.22);
    g.fillEllipse(14, 24, 26, 47);  // Halo naranja semitransparente.
    g.fillStyle(0xffb52d, 0.8);
    g.fillEllipse(14, 20, 16, 36);  // Plasma exterior.
    g.fillStyle(0xfff8b2, 1);
    g.fillEllipse(14, 16, 8, 24);   // Nucleo amarillo-blanco.
    g.generateTexture('bullet', 28, 50);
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
    // C2-C1: capsula metalica con nucleo verde. La textura sigue
    // llamandose 'shieldPowerup' para no alterar pools ni colisiones.
    g.fillStyle(0x071c25, 0.45); g.fillRoundedRect(2, 2, 44, 54, 16);
    g.fillStyle(0x9ab9c3, 1); g.fillRoundedRect(6, 5, 36, 48, 13);
    g.fillStyle(0x263f4d, 1); g.fillRoundedRect(11, 10, 26, 38, 10);
    g.fillStyle(0x24ed87, 0.3); g.fillEllipse(24, 29, 25, 34);
    g.fillStyle(0x5bffad, 1); g.fillEllipse(24, 29, 15, 24);
    g.fillStyle(0xe3ffed, 0.9); g.fillEllipse(24, 26, 6, 12);
    g.fillStyle(0xeffbff, 0.8); g.fillRect(17, 6, 14, 3);
    g.generateTexture('shieldPowerup', 48, 58);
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
    this.player.setDisplaySize(122, 128); // C2-C1R1: +22% visual.
    this.player.setCollideWorldBounds(true);     // No puede salir de la pantalla
    // Conservamos la zona de impacto anterior en pixeles visibles.
    // Arcade Physics setSize recibe medidas de textura, no de display.
    this.player.body.setSize((100 * 0.66) / this.player.scaleX,
      (105 * 0.72) / this.player.scaleY);            // Caja de colisión algo menor que el dibujo (más justo)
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
    // Esfera translúcida: sin contorno circular permanente.
    // Solo el impacto genera una onda visible sobre la membrana.
    this.shieldField.fillStyle(color, 0.045 + impact * 0.32 + pulse * 0.16);
    this.shieldField.fillEllipse(0, 0, 140, 148);
    if (impact > 0) {
      const radiusFactor = 1 - impact;
      this.shieldField.lineStyle(5, color, impact * 0.9);
      this.shieldField.strokeEllipse(0, 0, 45 + radiusFactor * 105, 48 + radiusFactor * 108);
      this.shieldField.lineStyle(2, 0xffffff, impact * 0.75);
      this.shieldField.strokeEllipse(0, 0, 43 + radiusFactor * 105, 46 + radiusFactor * 108);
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
      if (this.isPausedByUser || this.menuActive) return;
      if (this.isGameOver || this.isVictory) {
        this.advanceLevel();          // En fin de partida, tocar = reintentar
        return;
      }
      this.dragStart = { px: pointer.x, py: pointer.y, sx: this.player.x, sy: this.player.y };
    });

    this.input.on('pointermove', (pointer) => {
      if (!this.dragStart || !pointer.isDown || this.isGameOver || this.isVictory || this.isPausedByUser || this.menuActive || this.isRespawning) return;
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
    this.keys.SPACE.on('down', () => { if (this.isGameOver || (this.isVictory && this.victoryScreenReady)) this.advanceLevel(); });
  }

  // -------------------------------------------------------------------
  // HUD: textos fijos en pantalla (en catalán; los idiomas llegan en la Fase 2)
  // -------------------------------------------------------------------
  // C2-A2: paneles oscuros de esquinas redondeadas, sin alterar mecanicas.
  // Las coordenadas estan en el lienzo logico 720x1280.
  makeHudPanel(x, y, width, height) {
    const g = this.add.graphics().setDepth(28);
    g.fillStyle(0x061a2b, 0.83);
    g.fillRoundedRect(x, y, width, height, 18);
    g.lineStyle(2, 0x39d9ef, 0.48);
    g.strokeRoundedRect(x, y, width, height, 18);
    return g;
  }

  createHud() {
    // Panel izquierdo: puntuacion. Centro: mundo, nivel y progreso.
    // Panel derecho: escudo, vidas y pausa (el boton se crea aparte).
    this.makeHudPanel(10, 10, 190, 66);
    this.makeHudPanel(207, 10, 305, 112);
    this.makeHudPanel(518, 10, 192, 135);
    const font = { fontFamily: 'Arial', fontSize: '25px', color: '#ffffff', fontStyle: 'bold' };
    this.scoreText = this.add.text(22, 28, '', font).setDepth(30);
    this.levelText = this.add.text(360, 24,
      `MERCURI · NIVELL ${String(this.levelNumber).padStart(2, '0')}`,
      { fontFamily: 'Arial', fontSize: '23px', color: '#ffffff', fontStyle: 'bold' })
      .setOrigin(0.5, 0).setDepth(30);

    // Vidas: naves mas grandes con un circulo luminoso discreto detras.
    this.lifeIcons = Array.from({ length: PLAYER.lives }, (_, i) => {
      const x = 551 + i * 56;
      this.add.circle(x, 46, 23, 0x1d7084, 0.30).setDepth(29);
      return this.add.image(x, 46, 'shipPlayer').setDisplaySize(41, 44).setDepth(30);
    });

    // Barra de progreso de extremos redondeados. Representa tiempo transcurrido.
    this.add.rectangle(360, 87, 274, 16, 0x102b39).setDepth(29);
    this.progressTrack = this.add.graphics().setDepth(30);
    this.progressTrack.fillStyle(0x173a49, 1);
    this.progressTrack.fillRoundedRect(223, 79, 274, 16, 8);
    this.progressFill = this.add.graphics().setDepth(31);

    // Escudo: tres unidades discretas representadas como porcentaje y barra.
    this.shieldText = this.add.text(535, 88, '',
      { fontFamily: 'Arial', fontSize: '21px', color: '#ffffff', fontStyle: 'bold' }).setDepth(30);
    this.shieldBar = this.add.graphics().setDepth(31);
    this.bossHealthText = this.add.text(GAME_WIDTH / 2, 155, '',
      { fontFamily: 'Arial', fontSize: '25px', color: '#ffb96b' }).setOrigin(0.5).setDepth(30);
    this.add.text(GAME_WIDTH - 10, GAME_HEIGHT - 10, `Planetrum ${GAME_VERSION}`,
      { fontFamily: 'Arial', fontSize: '20px', color: '#a7b7c0' }).setOrigin(1, 1).setDepth(30);
    this.updateHud();
  }

  updateHud() {
    this.scoreText.setText(`Punts: ${this.score}`);
    this.lifeIcons.forEach((icon, i) => icon.setVisible(i < this.lives));
    const percent = Math.round(100 * this.shield / PLAYER.shieldMax);
    const color = this.shield >= 3 ? 0x36dfff : this.shield === 2 ? 0xffc54a : 0xff405a;
    this.shieldText.setText(`ESCUT ${percent}%`);
    this.shieldBar.clear();
    this.shieldBar.fillStyle(0x163647, 1);
    this.shieldBar.fillRoundedRect(535, 118, 157, 12, 6);
    if (this.shield > 0) {
      this.shieldBar.fillStyle(color, 1);
      this.shieldBar.fillRoundedRect(535, 118, 157 * this.shield / PLAYER.shieldMax, 12, 6);
    }
    if (this.bossHealthText) this.bossHealthText.setText(
      this.boss?.active ? `FORJA ORBITAL ${this.boss.getData('hp')}/90` : '');
  }

  // -------------------------------------------------------------------
  // C2-A: pausa y ajustes. No modifica las oleadas ni el equilibrio.
  // Se congela la simulacion, pero la interfaz continua recibiendo toques.
  // -------------------------------------------------------------------
  // C2-A3: interfaz redondeada para pausa, ajustes y confirmacion.
  // La simulacion se congela; solo se cambian los elementos visuales.
  createPauseInterface() {
    // Boton redondeado coherente con los paneles del HUD.
    const bg = this.add.graphics().setDepth(34);
    bg.fillStyle(0x0b3a50, 0.96).fillRoundedRect(636, 157, 62, 62, 18);
    bg.lineStyle(2, 0x59e5f3, 0.85).strokeRoundedRect(636, 157, 62, 62, 18);
    this.pauseButton = this.add.text(667, 188, 'Ⅱ',
      {fontFamily:'Arial',fontSize:'39px',color:'#ffffff',fontStyle:'bold'})
      .setOrigin(0.5).setDepth(35);
    const hit = this.add.zone(667, 188, 70, 70).setDepth(36).setInteractive({useHandCursor:true});
    hit.on('pointerdown', (pointer, lx, ly, event) => {
      event.stopPropagation();
      if (!this.isGameOver && !this.isVictory) this.openPauseMenu();
    });
    this.input.keyboard.on('keydown-P', () => {
      if (this.isPausedByUser) this.closePauseMenu();
      else if (!this.isGameOver && !this.isVictory) this.openPauseMenu();
    });
    this.pauseUi = [];
  }

  // Todas las piezas creadas se registran para eliminarlas al cambiar de menu.
  addPausePanel(title, subtitle = '') {
    const dim = this.add.rectangle(GAME_WIDTH/2,GAME_HEIGHT/2,GAME_WIDTH,GAME_HEIGHT,0x020d17,0.78).setDepth(50);
    const panel = this.add.graphics().setDepth(51);
    panel.fillStyle(0x082638,0.97).fillRoundedRect(84,285,552,720,38);
    panel.lineStyle(3,0x42d8eb,0.9).strokeRoundedRect(84,285,552,720,38);
    const heading = this.add.text(GAME_WIDTH/2,345,title,
      {fontFamily:'Arial',fontSize:'48px',color:'#e3fcff',fontStyle:'bold'}).setOrigin(0.5).setDepth(52);
    this.pauseUi.push(dim,panel,heading);
    if (subtitle) this.pauseUi.push(this.add.text(GAME_WIDTH/2,425,subtitle,
      {fontFamily:'Arial',fontSize:'26px',color:'#bbdbe4',align:'center',wordWrap:{width:470}})
      .setOrigin(0.5).setDepth(52));
  }

  addPauseText(y,label,action,danger=false) {
    const x=GAME_WIDTH/2, w=425,h=80;
    const bg=this.add.graphics().setDepth(52);
    bg.fillStyle(danger?0x612b3b:0x12566b,0.98).fillRoundedRect(x-w/2,y-h/2,w,h,22);
    bg.lineStyle(2,danger?0xff889c:0x72e5ee,0.85).strokeRoundedRect(x-w/2,y-h/2,w,h,22);
    const text=this.add.text(x,y,label,
      {fontFamily:'Arial',fontSize:'28px',fontStyle:'bold',color:'#ffffff'})
      .setOrigin(0.5).setDepth(53);
    const hit=this.add.zone(x,y,w,h).setDepth(54).setInteractive({useHandCursor:true});
    hit.on('pointerdown',(pointer,lx,ly,event)=>{event.stopPropagation();action();});
    this.pauseUi.push(bg,text,hit);
  }

  clearPauseUi() {
    this.pauseUi.forEach(item=>item.destroy());
    this.pauseUi=[];
  }

  // Separar el cambio de vista de la pausa evita reanudar accidentalmente.
  showPauseMain() {
    this.clearPauseUi();
    this.addPausePanel('PAUSA','MERCURI · NIVELL '+String(this.levelNumber).padStart(2,'0'));
    this.addPauseText(550,'CONTINUAR',()=>this.closePauseMenu());
    this.addPauseText(665,'CONFIGURACIÓ',()=>this.showPauseSettings());
    this.addPauseText(780,'ABANDONAR NIVELL',()=>this.confirmExitLevel(),true);
  }

  openPauseMenu() {
    if (this.isPausedByUser) return;
    this.isPausedByUser=true;
    this.dragStart=null;
    this.player.body.setVelocity(0,0);
    this.physics.world.pause();
    this.time.paused=true;
    this.tweens.pauseAll();
    this.showPauseMain();
  }

  showPauseSettings() {
    this.clearPauseUi();
    this.addPausePanel('CONFIGURACIÓ','El so encara no està implementat.');
    this.addPauseText(585,this.sound.mute?'SO: DESACTIVAT':'SO: ACTIVAT',()=>{
      this.sound.mute=!this.sound.mute;
      this.showPauseSettings();
    });
    this.addPauseText(720,'TORNAR',()=>this.showPauseMain());
  }

  confirmExitLevel() {
    this.clearPauseUi();
    this.addPausePanel('ABANDONAR?','Perdràs el progrés d’aquest intent.');
    this.addPauseText(590,'CONTINUAR JUGANT',()=>this.showPauseMain());
    // El mapa no existe aun; no fingimos navegar a una pantalla inexistente.
    this.addPauseText(720,'REINICIAR NIVELL',()=>{
      this.closePauseMenu();
      this.scene.restart({level:this.levelNumber,score:this.levelStartScore,
        lives:this.lives,debug:this.debugRun});
    },true);
  }

  closePauseMenu() {
    if (!this.isPausedByUser) return;
    this.clearPauseUi();
    this.time.paused=false;
    this.tweens.resumeAll();
    this.physics.world.resume();
    this.isPausedByUser=false;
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

  // C2-B: primero despega la nave; SOLO despues aparece la victoria.
  // No modifica la puntuacion, las vidas ni el criterio de final de nivel.
  victory() {
    if (this.isGameOver || this.isVictory) return;
    this.isVictory = true;
    this.victoryScreenReady = false;
    this.finalScore = this.score; // Fotografia inmutable de la puntuacion.
    this.dragStart = null;

    // Eliminar proyectiles sin alterar el pool ni contabilizar impactos.
    this.playerBullets.children.each(b => { if (b.active) b.disableBody(true, true); });
    this.enemyBullets.children.each(b => { if (b.active) b.disableBody(true, true); });
    // Detener el combate. Las animaciones de Phaser siguen funcionando.
    this.physics.world.pause();
    this.player.body.setVelocity(0, 0);
    this.player.setCollideWorldBounds(false);
    this.shieldField.setVisible(false);
    this.pauseButton.setVisible(false);
    this.tweens.killTweensOf(this.mercuryBackground);

    // El brillo de los motores acompana a la nave mientras sale.
    if (this.engineTrail) {
      this.engineTrail.emitting = true;
      this.engineTrail.setDepth(12);
    }
    this.tweens.add({
      targets: this.player,
      y: -this.player.displayHeight,
      duration: 1250,
      ease: 'Cubic.In',
      onComplete: () => {
        if (this.engineTrail) this.engineTrail.emitting = false;
        this.player.setVisible(false);
        this.showVictoryScreen();
      }
    });
  }

  // Pantalla con el mismo estilo redondeado del HUD y los menus de pausa.
  showVictoryScreen() {
    if (!this.isVictory || this.victoryScreenReady) return;
    this.add.rectangle(GAME_WIDTH / 2, GAME_HEIGHT / 2,
      GAME_WIDTH, GAME_HEIGHT, 0x03111c, 0.72).setDepth(40);
    const panel = this.add.graphics().setDepth(41);
    panel.fillStyle(0x082638, 0.97).fillRoundedRect(58, 395, 604, 465, 34);
    panel.lineStyle(3, 0x68f0d1, 0.95).strokeRoundedRect(58, 395, 604, 465, 34);

    // Destellos breves sobre el panel, sin efectos permanentes costosos.
    for (let i = 0; i < 5; i++) {
      this.time.delayedCall(i * 120, () =>
        this.explodeAt(130 + i * 115, 450, 15));
    }
    const title = this.add.text(GAME_WIDTH / 2, 500, 'NIVELL SUPERAT!',
      {fontFamily:'Arial',fontSize:'49px',color:'#a6ffdf',fontStyle:'bold'})
      .setOrigin(0.5).setDepth(45).setScale(0.55);
    this.tweens.add({targets:title,scale:1,duration:550,ease:'Back.Out'});
    this.add.text(GAME_WIDTH / 2, 595,
      `PUNTS DEL NIVELL: ${this.finalScore - this.levelStartScore}`,
      {fontFamily:'Arial',fontSize:'27px',color:'#ffffff'})
      .setOrigin(0.5).setDepth(45);
    this.add.text(GAME_WIDTH / 2, 650,
      `TOTAL ACUMULAT: ${this.finalScore}`,
      {fontFamily:'Arial',fontSize:'30px',color:'#ffffff',fontStyle:'bold'})
      .setOrigin(0.5).setDepth(45);

    const x=GAME_WIDTH/2,y=760,w=430,h=76;
    const button=this.add.graphics().setDepth(45);
    button.fillStyle(0x126b77,0.98).fillRoundedRect(x-w/2,y-h/2,w,h,22);
    button.lineStyle(2,0x7fffc2,1).strokeRoundedRect(x-w/2,y-h/2,w,h,22);
    this.add.text(x,y,this.levelNumber < 4 ? 'SEGÜENT NIVELL' : 'TORNAR A COMENÇAR',
      {fontFamily:'Arial',fontSize:'29px',color:'#ffffff',fontStyle:'bold'})
      .setOrigin(0.5).setDepth(46);
    const hit=this.add.zone(x,y,w,h).setDepth(47).setInteractive({useHandCursor:true});
    hit.on('pointerdown',(pointer,lx,ly,event)=>{
      event.stopPropagation();
      if (this.victoryScreenReady) this.advanceLevel();
    });
    this.victoryScreenReady=true;
  }

  advanceLevel() {
    // Al terminar Mercurio, volver al menu principal sin iniciar otra partida.
    if (this.isVictory && this.levelNumber >= 4) {
      this.scene.start('MenuScene');
      return;
    }
    const next = this.isVictory ? this.levelNumber + 1 : this.levelNumber;
    this.scene.restart({ level: next, skipMenu: true,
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
    // Agrandar la nave sin agrandar su zona vulnerable.
    const visualScale = kind === 'heavy' ? 1.10 : 1.17;
    e.setDisplaySize(spec.width * visualScale, spec.height * visualScale);
    // La caja visible conserva las dimensiones originales anteriores.
    e.body.setSize((spec.width * 0.60) / e.scaleX,
      (spec.height * 0.60) / e.scaleY);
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
    if (this.engineTrail && !this.isVictory) this.engineTrail.emitting = !this.isRespawning && !this.isGameOver;
    if (this.isGameOver || this.isVictory || this.isPausedByUser || this.menuActive) return;
    // Actualizacion visual, independiente de los disparos y las oleadas.
    const progress = Phaser.Math.Clamp((time - this.levelStartedAt) /
      (this.level.duration * 1000), 0, 1);
    // Redibujamos solo la barra visual; no afecta a los tiempos del nivel.
    this.progressFill.clear();
    if (progress > 0) {
      this.progressFill.fillStyle(0x4af0ce, 1);
      this.progressFill.fillRoundedRect(223, 79, Math.max(8, 274 * progress), 16, 8);
    }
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
