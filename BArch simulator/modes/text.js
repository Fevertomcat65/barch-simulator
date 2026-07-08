// modes/text.js — 文字模式
// 职责：文字选择叙事模式的启动和界面编排

class TextMode {
  constructor() {
    this.game = null;
    this.renderer = null;
  }

  start(containerId, options) {
    options = options || {};
    this.game = new Game();
    this.game.init(options);
    this.setupGame(containerId);

    // 显示录取通知书动画，然后进入第一个场景
    this.showAdmissionLetter(containerId, function() {
      this.renderer.initUI(containerId);
      this.renderer.showInitialSavePicker(containerId, function() {
        var firstScene = this.game.scenes.find(function(s) { return s.id === "intro_01"; });
        if (firstScene) {
          this.renderer.renderScene(firstScene, this.game.state);
        } else {
          this.renderer.showMessage("游戏数据未加载。请确认 data/scenes.json 中包含了 intro_01 场景。");
        }
      }.bind(this));
    }.bind(this));
  }

  // 用已有 Game 实例启动（读档时使用，跳过录取动画）
  startWithGame(containerId, game) {
    this.game = game;
    this.setupGame(containerId);
    var scene = this.game.scenes.find(function(s) { return s.id === this.game.state.currentSceneId; }.bind(this));
    if (scene) {
      this.renderer.renderScene(scene, this.game.state);
    } else {
      this.renderer.showMessage("读档成功，但找不到当前场景 " + this.game.state.currentSceneId);
    }
  }

  setupGame(containerId) {
    this.renderer = new Renderer(this.game);
    this.renderer.initUI(containerId);

    this.game.onStateChange = function(state) {
      this.renderer.renderAttrBar(state);
      this.renderer.renderStatusBar(state);
    }.bind(this);

    window.barch = { game: this.game, renderer: this.renderer };
  }

  showAdmissionLetter(containerId, onComplete) {
    var container = document.getElementById(containerId);
    var state = this.game.state;
    var tierLabel = this.game.getSchoolLabel(state.schoolTier);

    container.innerHTML =
      '<div class="admission-screen" id="admission-screen">' +
        '<div class="admission-envelope" id="admission-envelope">✉️</div>' +
        '<p class="admission-hint">点击信封打开录取通知书</p>' +
        '<div class="admission-letter" id="admission-letter">' +
          '<div class="admission-seal">🏛️</div>' +
          '<p class="admission-school-name">' + state.schoolName + '</p>' +
          '<p class="admission-tier-label">' + tierLabel + '</p>' +
          '<p class="admission-player-name">' + state.playerName + ' 同学</p>' +
          '<p class="admission-greeting">经审核，你已被我校建筑学专业录取。</p>' +
          '<button class="admission-continue-btn" id="btn-admission-continue">开始大学生活</button>' +
        '</div>' +
      '</div>';

    document.getElementById("admission-screen").onclick = function(e) {
      if (e.target.id === "btn-admission-continue") return;
      var envelope = document.getElementById("admission-envelope");
      var letter = document.getElementById("admission-letter");
      if (envelope && letter && !letter.classList.contains("visible")) {
        envelope.classList.add("opened");
        setTimeout(function() {
          envelope.style.display = "none";
          letter.classList.add("visible");
        }, 400);
      }
    };

    document.getElementById("btn-admission-continue").onclick = function() {
      onComplete();
    };
  }
}
