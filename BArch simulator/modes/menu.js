// modes/menu.js — 主菜单模式
// 职责：标题画面、开始游戏、存档管理

class MenuMode {
  constructor() {
    this.container = null;
  }

  start(containerId) {
    this.container = document.getElementById(containerId);
    this.renderMenu();
  }

  // ========== 主菜单视图 ==========

  renderMenu() {
    this.container.innerHTML =
      '<div class="menu-screen">' +
        '<div class="menu-logo">' +
          '<div class="menu-icon">🏛</div>' +
          '<h1 class="menu-title">建筑生模拟器</h1>' +
          '<p class="menu-subtitle">BArch Simulator — 建筑学五年生存实录</p>' +
        '</div>' +
        '<div class="menu-actions">' +
          '<button class="menu-btn primary" id="btn-start">开始游戏</button>' +
          '<button class="menu-btn" id="btn-saves">存档管理</button>' +
        '</div>' +
        '<p class="menu-version">v0.1 — 大一上</p>' +
      '</div>';

    document.getElementById("btn-start").onclick = this.onStartGame.bind(this);
    document.getElementById("btn-saves").onclick = this.onSaveManager.bind(this);
  }

  onStartGame() {
    var charMode = new CharacterMode();
    charMode.start(this.container.id);
  }

  // ========== 存档管理 ==========

  onSaveManager() {
    var self = this;
    var mgr = new SaveManager();
    mgr.show(this.container.id, {
      mode: "manage",
      game: new Game(),
      onBack: function() {
        self.renderMenu();
      },
      onLoad: function(slot) {
        var game = new Game();
        var ok = game.load(slot);
        if (!ok) {
          alert("读档失败，存档可能已损坏。");
          return;
        }
        // 恢复游戏
        var textMode = new TextMode();
        textMode.startWithGame(self.container.id, game);
      }
    });
  }
}
