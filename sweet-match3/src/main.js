import Phaser from "phaser";
import "./style.css";

const W = 420;
const H = 760;
const SIZE = 8;
const CELL = 44;
const BOARD_X = (W - SIZE * CELL) / 2;
const BOARD_Y = 236;
const CANDIES = [
  { emoji: "🍬", color: 0xff7da8 },
  { emoji: "🍭", color: 0x72d7ff },
  { emoji: "🍊", color: 0xffad42 },
  { emoji: "🍇", color: 0xb58aff },
  { emoji: "🍏", color: 0x8ddd72 },
  { emoji: "🍒", color: 0xff5c68 }
];

class GameScene extends Phaser.Scene {
  constructor() {
    super("GameScene");
    this.grid = [];
    this.tiles = [];
    this.score = 0;
    this.moves = 25;
    this.target = 1200;
    this.selected = null;
    this.busy = false;
    this.level = 1;
  }

  create() {
    this.cameras.main.setBackgroundColor("#29134d");
    this.add.rectangle(W/2, H/2, W, H, 0x29134d);
    this.add.text(W/2, 44, "SWEET MATCH", {
      fontFamily: "Arial", fontSize: "31px", fontStyle: "bold", color: "#ffffff",
      stroke: "#8a3fbd", strokeThickness: 7
    }).setOrigin(0.5);
    this.add.text(W/2, 82, "MATCH 3 • PUZZLE ADVENTURE", {
      fontFamily: "Arial", fontSize: "11px", color: "#f5d8ff", letterSpacing: 2
    }).setOrigin(0.5);

    this.add.rectangle(W/2, 153, 350, 94, 0x4b2670, 18).setStrokeStyle(2, 0x9c67c5);
    this.scoreText = this.add.text(54, 126, "SCORE", {fontSize:"12px", color:"#e9caff", fontStyle:"bold"});
    this.scoreValue = this.add.text(54, 151, "0", {fontSize:"26px", color:"#ffffff", fontStyle:"bold"});
    this.movesText = this.add.text(206, 126, "MOVES", {fontSize:"12px", color:"#e9caff", fontStyle:"bold"});
    this.movesValue = this.add.text(206, 151, String(this.moves), {fontSize:"26px", color:"#ffffff", fontStyle:"bold"});
    this.targetText = this.add.text(330, 126, "TARGET", {fontSize:"12px", color:"#e9caff", fontStyle:"bold"});
    this.targetValue = this.add.text(330, 151, String(this.target), {fontSize:"26px", color:"#ffffff", fontStyle:"bold"}).setOrigin(0,0);

    this.add.rectangle(W/2, BOARD_Y + SIZE*CELL/2, SIZE*CELL+12, SIZE*CELL+12, 0x4a256c, 14)
      .setStrokeStyle(3, 0x9d6ac5);
    this.add.text(W/2, 211, "SWAP ADJACENT CANDIES", {
      fontSize:"11px", color:"#e6c8ff", fontStyle:"bold", letterSpacing:1
    }).setOrigin(0.5);

    this.add.text(W/2, 610, "Match 3 or more candies to score points!", {
      fontSize:"13px", color:"#f7eaff"
    }).setOrigin(0.5);
    this.add.text(W/2, 635, "Your best score is saved on this device.", {
      fontSize:"11px", color:"#c9a7e6"
    }).setOrigin(0.5);

    this.best = Number(localStorage.getItem("sweet-match-best") || 0);
    this.bestText = this.add.text(W/2, 680, `BEST: ${this.best}`, {
      fontSize:"15px", color:"#ffe28a", fontStyle:"bold"
    }).setOrigin(0.5);

    this.newGameButton = this.add.text(W/2, 720, "↻  RESTART LEVEL", {
      fontSize:"16px", color:"#ffffff", fontStyle:"bold", backgroundColor:"#a348c7",
      padding:{x:20,y:10}
    }).setOrigin(0.5).setInteractive({useHandCursor:true});
    this.newGameButton.on("pointerdown", () => this.restartGame());

    this.createGrid();
    this.drawGrid();
    this.input.on("pointerdown", (pointer) => this.handleBoardTap(pointer));
  }

  createGrid() {
    this.grid = [];
    for (let r=0; r<SIZE; r++) {
      const row = [];
      for (let c=0; c<SIZE; c++) {
        let type;
        do { type = Phaser.Math.Between(0, CANDIES.length-1); }
        while ((c>=2 && row[c-1]===type && row[c-2]===type) ||
               (r>=2 && this.grid[r-1][c]===type && this.grid[r-2][c]===type));
        row.push(type);
      }
      this.grid.push(row);
    }
  }

  drawGrid() {
    this.tiles.forEach(t => t.destroy());
    this.tiles = [];
    for (let r=0; r<SIZE; r++) {
      for (let c=0; c<SIZE; c++) {
        const x = BOARD_X + c*CELL + CELL/2;
        const y = BOARD_Y + r*CELL + CELL/2;
        const tile = this.add.container(x,y);
        const bg = this.add.rectangle(0,0,CELL-3,CELL-3,0x653a88,8).setStrokeStyle(1,0x8f62b0);
        const candy = this.add.text(0,0,CANDIES[this.grid[r][c]].emoji,{fontSize:"27px"}).setOrigin(0.5);
        tile.add([bg,candy]);
        tile.setSize(CELL,CELL);
        tile.setData({r,c});
        this.tiles.push(tile);
      }
    }
  }

  handleBoardTap(pointer) {
    if (this.busy || this.moves <= 0 || this.score >= this.target) return;
    const c = Math.floor((pointer.x - BOARD_X) / CELL);
    const r = Math.floor((pointer.y - BOARD_Y) / CELL);
    if (r<0 || r>=SIZE || c<0 || c>=SIZE) return;
    if (!this.selected) {
      this.selected = {r,c};
      this.highlight(r,c,true);
      return;
    }
    const first = this.selected;
    this.highlight(first.r,first.c,false);
    this.selected = null;
    if (Math.abs(first.r-r)+Math.abs(first.c-c) !== 1) {
      this.selected = {r,c};
      this.highlight(r,c,true);
      return;
    }
    this.swap(first,{r,c});
  }

  highlight(r,c,on) {
    const tile = this.tiles.find(t => t.getData("r")===r && t.getData("c")===c);
    if (tile) tile.setScale(on ? 1.12 : 1);
  }

  async swap(a,b) {
    this.busy = true;
    this.swapData(a,b);
    this.drawGrid();
    await this.delay(120);
    let matches = this.findMatches();
    if (!matches.length) {
      this.swapData(a,b);
      this.drawGrid();
      this.busy = false;
      return;
    }
    this.moves--;
    this.updateHUD();
    await this.resolveMatches(matches);
    this.busy = false;
    this.checkEnd();
  }

  swapData(a,b) {
    const temp = this.grid[a.r][a.c];
    this.grid[a.r][a.c] = this.grid[b.r][b.c];
    this.grid[b.r][b.c] = temp;
  }

  findMatches() {
    const found = new Set();
    for (let r=0;r<SIZE;r++) {
      let run=1;
      for (let c=1;c<=SIZE;c++) {
        if (c<SIZE && this.grid[r][c]===this.grid[r][c-1]) run++;
        else {
          if (run>=3) for(let k=c-run;k<c;k++) found.add(`${r},${k}`);
          run=1;
        }
      }
    }
    for (let c=0;c<SIZE;c++) {
      let run=1;
      for (let r=1;r<=SIZE;r++) {
        if (r<SIZE && this.grid[r][c]===this.grid[r-1][c]) run++;
        else {
          if (run>=3) for(let k=r-run;k<r;k++) found.add(`${k},${c}`);
          run=1;
        }
      }
    }
    return [...found].map(v=>v.split(",").map(Number));
  }

  async resolveMatches(matches) {
    while (matches.length) {
      this.score += matches.length * 60;
      for (const [r,c] of matches) this.grid[r][c] = -1;
      this.updateHUD();
      this.drawGrid();
      await this.delay(170);
      for (let c=0;c<SIZE;c++) {
        const remaining=[];
        for(let r=SIZE-1;r>=0;r--) if(this.grid[r][c]!==-1) remaining.push(this.grid[r][c]);
        while(remaining.length<SIZE) remaining.push(Phaser.Math.Between(0,CANDIES.length-1));
        for(let r=SIZE-1;r>=0;r--) this.grid[r][c]=remaining[SIZE-1-r];
      }
      this.drawGrid();
      await this.delay(120);
      matches=this.findMatches();
    }
  }

  updateHUD() {
    this.scoreValue.setText(String(this.score));
    this.movesValue.setText(String(this.moves));
  }

  checkEnd() {
    if (this.score >= this.target) {
      this.showMessage("LEVEL COMPLETE!", "Great job! Tap restart to play again.");
    } else if (this.moves <= 0) {
      this.showMessage("OUT OF MOVES!", "Try again and beat your best score.");
    }
    if (this.score > this.best) {
      this.best=this.score;
      localStorage.setItem("sweet-match-best",String(this.best));
      this.bestText.setText(`BEST: ${this.best}`);
    }
  }

  showMessage(title,subtitle) {
    if (this.messagePanel) this.messagePanel.destroy();
    this.messagePanel=this.add.container(W/2,BOARD_Y+SIZE*CELL/2);
    const shade=this.add.rectangle(0,0,330,150,0x24103d,0.96).setStrokeStyle(3,0xffd66b);
    const t=this.add.text(0,-28,title,{fontSize:"23px",fontStyle:"bold",color:"#ffe28a"}).setOrigin(0.5);
    const s=this.add.text(0,17,subtitle,{fontSize:"12px",color:"#ffffff",align:"center",wordWrap:{width:280}}).setOrigin(0.5);
    this.messagePanel.add([shade,t,s]);
  }

  restartGame() {
    this.score=0; this.moves=25; this.selected=null; this.busy=false;
    if(this.messagePanel) this.messagePanel.destroy();
    this.updateHUD();
    this.createGrid();
    this.drawGrid();
  }

  delay(ms) { return new Promise(resolve=>this.time.delayedCall(ms,resolve)); }
}

new Phaser.Game({
  type: Phaser.AUTO,
  parent: "game-root",
  width: W,
  height: H,
  backgroundColor: "#29134d",
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  scene: [GameScene],
  render: { antialias: true, pixelArt: false }
});