// modes/character.js — 角色创建模式
// 职责：随机背景抽取+重抽、名字定制、确认后进入游戏

class CharacterMode {
  constructor() {
    this.container = null;
    this.background = null;
    this.remainingRerolls = 3;
    this.defaultName = "";
  }

  start(containerId) {
    this.container = document.getElementById(containerId);
    const tempGame = new Game();
    this.background = this.randomBackground(tempGame);
    this.remainingRerolls = 3;
    this.defaultName = tempGame.generatePlayerName(window.GAME_DATA.names);
    this.render();
  }

  randomBackground(tempGame) {
    const all = tempGame.getAllBackgrounds();
    return all[Math.floor(Math.random() * all.length)];
  }

  reroll() {
    if (this.remainingRerolls <= 0) return;
    const tempGame = new Game();
    const all = tempGame.getAllBackgrounds();
    const pool = all.length > 1 ? all.filter(b => b.name !== this.background.name) : all;
    this.background = pool[Math.floor(Math.random() * pool.length)];
    this.remainingRerolls--;
    this.render();
  }

  render() {
    const attrLabels = { design: "设计", stamina: "体力", mentality: "心态", social: "社交", knowledge: "学识" };
    const bg = this.background;

    const bonuses = Object.entries(bg.attr)
      .filter(([, v]) => v !== 0)
      .map(([k, v]) => {
        const label = attrLabels[k] || k;
        const sign = v > 0 ? "+" : "";
        return label + " " + sign + v;
      })
      .join("、");

    const rerollDisabled = this.remainingRerolls <= 0;
    const rerollBtnHtml = rerollDisabled
      ? '<button class="menu-btn" disabled>重抽（次数已用完）</button>'
      : '<button class="menu-btn" id="btn-reroll">重抽（剩余 ' + this.remainingRerolls + ' 次）</button>';

    this.container.innerHTML =
      '<div class="char-screen">' +
        '<h2 class="char-title">角色创建</h2>' +

        '<div class="char-section">' +
          '<p class="char-label">你的出身（随机抽取，不满意可重抽）</p>' +
          '<div class="bg-card selected">' +
            '<div class="bg-card-name">' + bg.name + '</div>' +
            '<div class="bg-card-bonus">' + (bonuses || "无加成") + '</div>' +
            '<div class="bg-card-income">月收入 ¥' + bg.income + '</div>' +
          '</div>' +
          rerollBtnHtml +
        '</div>' +

        '<div class="char-section">' +
          '<p class="char-label">你的名字</p>' +
          '<input type="text" id="input-name" class="char-input" value="' + this.defaultName + '" maxlength="6">' +
        '</div>' +

        '<div class="char-actions">' +
          '<button class="menu-btn" id="btn-back-menu">返回主菜单</button>' +
          '<button class="menu-btn primary" id="btn-confirm">确认开始</button>' +
        '</div>' +
      '</div>';

    if (!rerollDisabled) {
      document.getElementById("btn-reroll").onclick = () => this.reroll();
    }
    document.getElementById("btn-back-menu").onclick = () => {
      const menu = new MenuMode();
      menu.start(this.container.id);
    };
    document.getElementById("btn-confirm").onclick = () => this.onConfirm();
  }

  onConfirm() {
    const nameInput = document.getElementById("input-name");
    const playerName = nameInput.value.trim() || this.defaultName;

    const textMode = new TextMode();
    textMode.start(this.container.id, {
      playerName: playerName,
      backgroundName: this.background.name
    });
  }
}
