// Planetrum v0.3-C2-C1R1 - MENU PRINCIPAL INDEPENDIENTE.
// Se carga antes de GameScene: no hay enemigos ni escenario de Mercurio detras.
// Los botones de futuros sistemas no se muestran como operativos.
import Phaser from 'phaser';
import { GAME_WIDTH, GAME_HEIGHT, GAME_VERSION } from '../config/gameConfig.js';

export default class MenuScene extends Phaser.Scene {
  constructor() { super('MenuScene'); }

  preload() {
    // Reutilizamos los graficos ORIGINALES de las naves del proyecto.
    // No se requieren imagenes externas ni dependencias nuevas.
    this.load.image('menuPlayer', 'assets/shipPlayer.png');
    this.load.image('menuCaza', 'assets/shipCaza.png');
    this.load.image('menuWave', 'assets/shipWave.png');
    this.load.image('menuHeavy', 'assets/shipHeavy.png');
  }

  create() {
    // Fondo propio de espacio profundo, distinto del escenario de Mercurio.
    this.cameras.main.setBackgroundColor('#020816');
    const backdrop = this.add.graphics();
    backdrop.fillGradientStyle(0x08162e,0x08162e,0x170d2b,0x170d2b,1);
    backdrop.fillRect(0,0,GAME_WIDTH,GAME_HEIGHT);
    // Luces y estrellas ligeras: objetos decorativos, sin fisica ni colisiones.
    this.stars=[];
    for (let i=0;i<90;i++) {
      const x=Phaser.Math.Between(0,GAME_WIDTH), y=Phaser.Math.Between(0,GAME_HEIGHT);
      const star=this.add.circle(x,y,Phaser.Math.FloatBetween(0.5,2),0xd5efff,
        Phaser.Math.FloatBetween(0.22,0.8));
      this.stars.push({star,speed:Phaser.Math.FloatBetween(5,17)});
    }
    // Composicion espacial con los sprites 2D existentes, sin inventar
    // modelos 3D ni cambiar los graficos usados durante el juego.
    const glow=this.add.circle(565,345,235,0x1b5d9e,0.15);
    const hero=this.add.image(360,430,'menuPlayer').setDisplaySize(310,325).setAngle(-9);
    hero.setDepth(4);
    const left=this.add.image(128,315,'menuCaza').setDisplaySize(128,143).setAngle(23).setAlpha(0.82);
    const right=this.add.image(594,490,'menuWave').setDisplaySize(125,126).setAngle(-20).setAlpha(0.86);
    const heavy=this.add.image(565,190,'menuHeavy').setDisplaySize(100,100).setAlpha(0.65);
    this.tweens.add({targets:hero,y:414,duration:2500,yoyo:true,repeat:-1,ease:'Sine.InOut'});
    this.tweens.add({targets:[left,right],alpha:0.55,duration:1800,yoyo:true,repeat:-1});
    this.add.text(360,70,'PLANETRUM',{
      fontFamily:'Arial',fontSize:'75px',fontStyle:'bold',color:'#ecfbff',
      stroke:'#127d9e',strokeThickness:6,shadow:{color:'#00caff',blur:18,fill:true}
    }).setOrigin(0.5).setDepth(10);
    this.add.text(360,150,'UN VIATGE PEL SISTEMA SOLAR',{
      fontFamily:'Arial',fontSize:'24px',color:'#a4d9e9',letterSpacing:2
    }).setOrigin(0.5).setDepth(10);
    // Los botones son Phaser interactivo, no texto incrustado en una imagen.
    this.makeButton(830,'▶','JUGAR',()=>this.scene.start('GameScene',{level:1,score:0,skipMenu:true}));
    this.makeButton(945,'⚙','CONFIGURACIÓ',()=>this.showSettings());
    this.add.text(360,1080,'◉ MONS    ⚒ HANGAR    ★ RÈCORDS',{
      fontFamily:'Arial',fontSize:'25px',color:'#7797aa'
    }).setOrigin(0.5);
    this.add.text(360,1122,'Pròximament',{
      fontFamily:'Arial',fontSize:'19px',color:'#668496'
    }).setOrigin(0.5);
    this.add.text(360,1235,`Planetrum ${GAME_VERSION}`,{
      fontFamily:'Arial',fontSize:'21px',color:'#b2c8d6'
    }).setOrigin(0.5);
  }

  makeButton(y,icon,label,action) {
    const x=360,w=455,h=84;
    const g=this.add.graphics().setDepth(12);
    g.fillStyle(0x103f58,0.94).fillRoundedRect(x-w/2,y-h/2,w,h,24);
    g.lineStyle(2,0x67e8f3,0.95).strokeRoundedRect(x-w/2,y-h/2,w,h,24);
    this.add.text(x-145,y,icon,{fontFamily:'Arial',fontSize:'34px',color:'#a9ffff'})
      .setOrigin(0.5).setDepth(13);
    this.add.text(x+20,y,label,{fontFamily:'Arial',fontSize:'30px',fontStyle:'bold',color:'#ffffff'})
      .setOrigin(0.5).setDepth(13);
    this.add.zone(x,y,w,h).setDepth(14).setInteractive({useHandCursor:true})
      .on('pointerdown',action);
  }

  showSettings() {
    // Ajustes provisionales sin activar sistemas de sonido inexistentes.
    const items=[];
    items.push(this.add.rectangle(360,640,720,1280,0x020914,0.88).setDepth(30));
    const p=this.add.graphics().setDepth(31);
    p.fillStyle(0x0b2b40,0.98).fillRoundedRect(65,395,590,480,34);
    p.lineStyle(3,0x64ddeb,0.9).strokeRoundedRect(65,395,590,480,34);
    items.push(p);
    items.push(this.add.text(360,490,'CONFIGURACIÓ',{
      fontFamily:'Arial',fontSize:'44px',color:'#e2faff',fontStyle:'bold'
    }).setOrigin(0.5).setDepth(32));
    items.push(this.add.text(360,605,'El so encara no està implementat.',{
      fontFamily:'Arial',fontSize:'26px',color:'#bcd8e3'
    }).setOrigin(0.5).setDepth(32));
    const hit=this.add.zone(360,750,430,85).setDepth(35).setInteractive({useHandCursor:true});
    const bg=this.add.graphics().setDepth(33);
    bg.fillStyle(0x12566b,1).fillRoundedRect(145,708,430,84,23);
    bg.lineStyle(2,0x75f1e5,1).strokeRoundedRect(145,708,430,84,23);
    items.push(bg);
    items.push(this.add.text(360,750,'TORNAR',{
      fontFamily:'Arial',fontSize:'31px',fontStyle:'bold',color:'#ffffff'
    }).setOrigin(0.5).setDepth(34));
    items.push(hit);
    hit.on('pointerdown',()=>items.forEach(item=>item.destroy()));
  }

  update(time,delta) {
    // Movimiento discreto de estrellas. La escena no usa fisica.
    for(const {star,speed} of this.stars) {
      star.y += speed*delta/1000;
      if(star.y>GAME_HEIGHT+3) star.y=-3;
    }
  }
}
