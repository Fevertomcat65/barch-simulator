// engine/renderer.js — 渲染器
// 职责：把游戏状态和场景数据变成 HTML
// 不修改游戏状态，只负责显示和事件绑定

class Renderer {
  constructor(game) {
    this.game = game;
    this.container = null;
  }

  // ========== 初始化界面结构 ==========

  initUI(containerId) {
    this.container = document.getElementById(containerId);
    this.container.innerHTML = '<div id="status-bar" class="status-bar"></div><div id="scene-area" class="scene-area"></div><div id="choices-area" class="choices-area"></div><div id="micro-area" class="micro-area"></div><div id="attr-bar" class="attr-bar"></div>';
  }

  // ========== 渲染场景 ==========

  renderScene(scene, state) {
    this.renderStatusBar(state);
    this.renderSceneContent(scene, state);

    if (scene.ending) {
      this.renderEnding(state);
      return;
    }

    this.renderChoices(scene, state);
    this.renderMicroActions(state);
    this.renderAttrBar(state);
  }

  renderStatusBar(state) {
    var el = document.getElementById("status-bar");
    if (!el) return;
    var effects = "";
    for (var i = 0; i < state.statusEffects.length; i++) {
      var e = state.statusEffects[i];
      effects += '<span class="status-tag status-' + e.id + '">' + e.label + '</span>';
    }
    var slotLabel = state.currentSaveSlot ? "槽" + state.currentSaveSlot : "未存";
    el.innerHTML = '<div class="status-top"><span class="status-semester">' + state.semester + '</span><span class="status-round">第 ' + state.round + ' 回合</span><span class="status-slot">💾 ' + slotLabel + '</span><div class="status-btns"><button class="status-menu-btn" id="btn-status-save" title="保存">💾</button><button class="status-menu-btn" id="btn-status-load" title="载入">📂</button><button class="status-menu-btn" id="btn-status-menu" title="菜单">🏠</button></div></div><div class="status-info"><span class="status-balance">余额：¥' + state.balance + '</span><span class="status-mood">理想值：' + (state.idealValue > 0 ? '+' : '') + state.idealValue + '</span>' + effects + '</div>';
    document.getElementById("btn-status-save").onclick = this.onSaveClick.bind(this);
    document.getElementById("btn-status-load").onclick = this.onLoadClick.bind(this);
    document.getElementById("btn-status-menu").onclick = this.onMenuClick.bind(this);
  }

  renderSceneContent(scene, state) {
    var el = document.getElementById("scene-area");
    if (!el) return;
    var text = this.game.resolvePlaceholders(scene.text, scene.npcArc);
    var title = scene.title ? '<h3 class="scene-title">' + scene.title + '</h3>' : "";
    el.innerHTML = title + '<p class="scene-text">' + text + '</p>';
    el.className = "scene-area mood-" + (scene.mood || "neutral");
  }

  renderChoices(scene, state) {
    var self = this;
    var el = document.getElementById("choices-area");
    if (!el) return;
    el.innerHTML = "";

    for (var index = 0; index < scene.choices.length; index++) {
      var choice = scene.choices[index];
      var btn = document.createElement("button");
      btn.className = "choice-btn";

      var locked = false;
      var lockReason = "";
      if (choice.require) {
        var reqKeys = Object.keys(choice.require);
        for (var ri = 0; ri < reqKeys.length; ri++) {
          var attr = reqKeys[ri];
          var minVal = choice.require[attr];
          if (attr === "flag") {
            if (state.flags.indexOf(minVal) === -1) { locked = true; lockReason = "需要前置：" + minVal; }
          } else if (attr === "idealValue") {
            if (state.idealValue < minVal) { locked = true; lockReason = "理想值 >= " + minVal; }
          } else if (attr === "rivalArc") {
            if (!state.npcArcs || state.npcArcs.rival < minVal) { locked = true; lockReason = "对手关系不足"; }
          } else if (attr === "friendArc") {
            if (!state.npcArcs || state.npcArcs.friend < minVal) { locked = true; lockReason = "好友关系不足"; }
          } else if (attr === "romanceArc") {
            if (!state.npcArcs || state.npcArcs.romance < minVal) { locked = true; lockReason = "恋情关系不足"; }
          } else if (state.attributes[attr] !== undefined && state.attributes[attr] < minVal) {
            locked = true;
            var attrLabels = { design: "设计", stamina: "体力", mentality: "心态", social: "社交", knowledge: "学识" };
            lockReason = (attrLabels[attr] || attr) + " >= " + minVal;
          }
        }
      }

      var choiceText = this.game.resolvePlaceholders(choice.text, scene.npcArc);
      if (locked) {
        btn.disabled = true;
        btn.innerHTML = '<span class="choice-label">' + String.fromCharCode(65 + index) + '.</span> ' + choiceText + ' <span class="choice-lock">🔒 ' + lockReason + '</span>';
      } else {
        btn.innerHTML = '<span class="choice-label">' + String.fromCharCode(65 + index) + '.</span> ' + choiceText;
        btn.onclick = (function(ch) { return function() { self.onChoiceClick(ch); }; })(choice);
      }
      el.appendChild(btn);
    }
  }

  renderMicroActions(state) {
    var el = document.getElementById("micro-area");
    if (!el) return;
    var limit = this.game.getMicroActionLimit();
    var used = state.microActionsThisRound;
    var remaining = limit - used;
    var label = "📋 课余微行动（剩余 " + remaining + "/" + limit + "）";
    if (remaining <= 0) label = "📋 课余微行动（已用完）";
    el.innerHTML = '<button class="micro-trigger-btn" id="btn-micro-trigger"' + (remaining <= 0 ? ' disabled' : '') + '>' + label + '</button>';
    if (remaining > 0) {
      document.getElementById("btn-micro-trigger").onclick = this.showMicroModal.bind(this, state);
    }
  }

  showMicroModal(state) {
    var self = this;
    var categories = this.game.microEventCategories;
    var catIds = Object.keys(categories);
    var limit = this.game.getMicroActionLimit();
    var used = state.microActionsThisRound;
    var remaining = limit - used;

    var catHtml = "";
    for (var i = 0; i < catIds.length; i++) {
      var catId = catIds[i];
      var cat = categories[catId];
      catHtml += remaining > 0
        ? '<button class="modal-micro-btn" data-cat-id="' + catId + '">' + cat.icon + ' ' + cat.label + '</button>'
        : '<button class="modal-micro-btn disabled" disabled>' + cat.icon + ' ' + cat.label + '</button>';
    }

    var overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "micro-modal";
    overlay.innerHTML = '<div class="modal-card" id="micro-modal-card"><h3 class="modal-title">课余微行动</h3><p class="modal-hint">本回合还可行动 ' + remaining + ' 次（共 ' + limit + ' 次）</p><div class="modal-actions" id="micro-category-list">' + catHtml + '</div><button class="modal-skip-btn" id="btn-modal-skip">不做任何事</button></div>';

    overlay.onclick = function(e) { if (e.target === overlay) self.closeMicroModal(); };
    document.body.appendChild(overlay);

    var btns = overlay.querySelectorAll(".modal-micro-btn:not(.disabled)");
    for (var j = 0; j < btns.length; j++) {
      btns[j].onclick = (function(catId) { return function() { self.onCategoryClick(catId); }; })(btns[j].dataset.catId);
    }
    document.getElementById("btn-modal-skip").onclick = this.onSkipMicro.bind(this);
  }

  onCategoryClick(catId) {
    var event = this.game.doMicroCategory(catId);
    if (!event) { this.closeMicroModal(); this.showMessage("本回合行动次数已用完。"); return; }

    var text = this.game.resolvePlaceholders(event.text);
    var card = document.getElementById("micro-modal-card");
    var limit = this.game.getMicroActionLimit();
    var used = this.game.state.microActionsThisRound;
    var remaining = limit - used;

    var againHtml = remaining > 0 ? '<button class="modal-micro-btn" id="btn-micro-again">继续行动（剩余 ' + remaining + ' 次）</button>' : '';
    card.innerHTML = '<h3 class="modal-title">' + this.game.microEventCategories[catId].icon + ' ' + this.game.microEventCategories[catId].label + '</h3><p class="narrative-result" style="border:none;margin-top:0;padding-top:8px;">' + text + '</p><div class="modal-actions" style="margin-top:12px;">' + againHtml + '<button class="modal-skip-btn" id="btn-modal-done">完成</button></div>';

    if (remaining > 0) {
      document.getElementById("btn-micro-again").onclick = function() { this.closeMicroModal(); this.showMicroModal(this.game.state); }.bind(this);
    }
    document.getElementById("btn-modal-done").onclick = this.closeMicroModal.bind(this);

    this.renderAttrBar(this.game.state);
    this.renderStatusBar(this.game.state);
    this.renderMicroActions(this.game.state);
  }

  closeMicroModal() { var m = document.getElementById("micro-modal"); if (m) m.remove(); }

  onSkipMicro() {
    this.closeMicroModal();
    var el = document.getElementById("micro-area");
    if (el) el.innerHTML = '<span class="micro-label">已跳过微行动</span>';
  }

  renderAttrBar(state) {
    var el = document.getElementById("attr-bar");
    if (!el) return;
    var attrs = state.attributes;
    var labels = { design: "设计", stamina: "体力", mentality: "心态", social: "社交", knowledge: "学识" };
    var keys = Object.keys(attrs), html = "";
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i], val = attrs[key], label = labels[key] || key;
      var width = Math.max(0, Math.min(100, val));
      var colorClass = val >= 70 ? "high" : val >= 40 ? "mid" : "low";
      html += '<div class="attr-item"><span class="attr-label">' + label + '</span><div class="attr-bar-bg"><div class="attr-bar-fill ' + colorClass + '" style="width:' + width + '%"></div></div><span class="attr-val">' + Math.round(val) + '</span></div>';
    }
    el.innerHTML = html;
  }

  // ========== 回合结算弹窗 ==========

  showRoundSummary(diff, onComplete) {
    if (!diff || !diff.hasChange) { onComplete(); return; }

    var attrLabels = { design: "设计", stamina: "体力", mentality: "心态", social: "社交", knowledge: "学识" };
    var lines = "";
    var attrKeys = Object.keys(diff.attrs);
    for (var i = 0; i < attrKeys.length; i++) {
      var key = attrKeys[i], delta = diff.attrs[key];
      var label = attrLabels[key] || key;
      var sign = delta > 0 ? "+" : "", cls = delta > 0 ? "diff-up" : "diff-down";
      lines += '<div class="diff-line ' + cls + '"><span class="diff-label">' + label + '</span><span class="diff-val">' + sign + delta + '</span></div>';
    }
    if (diff.balance !== 0) {
      var bSign = diff.balance > 0 ? "+" : "", bCls = diff.balance > 0 ? "diff-up" : "diff-down";
      lines += '<div class="diff-line ' + bCls + '"><span class="diff-label">余额</span><span class="diff-val">' + bSign + '¥' + diff.balance + '</span></div>';
    }
    if (diff.ideal !== 0) {
      var iSign = diff.ideal > 0 ? "+" : "", iCls = diff.ideal > 0 ? "diff-up" : "diff-down";
      lines += '<div class="diff-line ' + iCls + '"><span class="diff-label">理想值</span><span class="diff-val">' + iSign + diff.ideal + '</span></div>';
    }

    var overlay = document.createElement("div");
    overlay.className = "modal-overlay summary-overlay";
    overlay.id = "summary-modal";
    overlay.innerHTML = '<div class="summary-card"><h3 class="summary-title">📊 回合结算</h3><div class="summary-diff">' + lines + '</div><button class="summary-btn" id="btn-summary-ok">继续</button></div>';
    document.body.appendChild(overlay);

    setTimeout(function() { overlay.classList.add("visible"); var c = overlay.querySelector(".summary-card"); if (c) c.classList.add("visible"); }, 50);

    document.getElementById("btn-summary-ok").onclick = function() {
      overlay.classList.remove("visible");
      setTimeout(function() { overlay.remove(); onComplete(); }, 300);
    };
  }

  // ========== 保存/载入内联弹窗 ==========

  showSavePicker() {
    var self = this;
    var saves = this.game.listSaves();
    var saveMap = {};
    for (var i = 0; i < saves.length; i++) { saveMap[saves[i].slot] = saves[i]; }

    var slotsHtml = "";
    for (var slot = 1; slot <= 3; slot++) {
      var data = saveMap[slot];
      var info = data ? new Date(data.timestamp).toLocaleString("zh-CN") : "空";
      slotsHtml += '<button class="modal-micro-btn slot-btn" data-slot="' + slot + '">存档 ' + slot + ' — ' + info + '</button>';
    }

    var overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "save-picker-modal";
    overlay.innerHTML = '<div class="modal-card"><h3 class="modal-title">💾 保存游戏</h3><div class="modal-actions">' + slotsHtml + '</div><button class="modal-skip-btn" id="btn-save-cancel">取消</button></div>';
    overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
    document.body.appendChild(overlay);

    var slotBtns = overlay.querySelectorAll(".slot-btn");
    for (var j = 0; j < slotBtns.length; j++) {
      slotBtns[j].onclick = (function(slot) {
        return function() {
          self.game.save(slot);
          overlay.remove();
          self.renderStatusBar(self.game.state);
        };
      })(parseInt(slotBtns[j].dataset.slot));
    }
    document.getElementById("btn-save-cancel").onclick = function() { overlay.remove(); };
  }

  showLoadPicker() {
    var self = this;
    var saves = this.game.listSaves();
    if (saves.length === 0) {
      alert("暂无存档。");
      return;
    }

    var slotsHtml = "";
    for (var i = 0; i < saves.length; i++) {
      var s = saves[i];
      var date = new Date(s.timestamp).toLocaleString("zh-CN");
      slotsHtml += '<button class="modal-micro-btn slot-btn" data-slot="' + s.slot + '">存档 ' + s.slot + ' — ' + date + '</button>';
    }

    var overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "load-picker-modal";
    overlay.innerHTML = '<div class="modal-card"><h3 class="modal-title">📂 读取存档</h3><p class="modal-hint">当前进度将被覆盖</p><div class="modal-actions">' + slotsHtml + '</div><button class="modal-skip-btn" id="btn-load-cancel">取消</button></div>';
    overlay.onclick = function(e) { if (e.target === overlay) overlay.remove(); };
    document.body.appendChild(overlay);

    var loadBtns = overlay.querySelectorAll(".slot-btn");
    for (var j = 0; j < loadBtns.length; j++) {
      loadBtns[j].onclick = (function(slot) {
        return function() {
          if (!confirm("确定读取存档 " + slot + "？当前进度将丢失。")) return;
          var ok = self.game.load(slot);
          if (!ok) { alert("读档失败。"); return; }
          overlay.remove();
          self.renderStatusBar(self.game.state);
          var scene = self.game.scenes.find(function(s) { return s.id === self.game.state.currentSceneId; });
          if (scene) { self.renderScene(scene, self.game.state); }
        };
      })(parseInt(loadBtns[j].dataset.slot));
    }
    document.getElementById("btn-load-cancel").onclick = function() { overlay.remove(); };
  }

  // 公开方法：开局选存档槽位（text.js 调用）
  showInitialSavePicker(containerId, onDone) {
    var self = this;
    var saves = this.game.listSaves();
    var saveMap = {};
    for (var i = 0; i < saves.length; i++) { saveMap[saves[i].slot] = saves[i]; }

    var slotsHtml = "";
    for (var slot = 1; slot <= 3; slot++) {
      var data = saveMap[slot];
      var info = data ? new Date(data.timestamp).toLocaleString("zh-CN") : "空";
      slotsHtml += '<button class="modal-micro-btn slot-btn" data-slot="' + slot + '">存档 ' + slot + ' — ' + info + '</button>';
    }

    var overlay = document.createElement("div");
    overlay.className = "modal-overlay";
    overlay.id = "init-save-picker";
    overlay.innerHTML = '<div class="modal-card"><h3 class="modal-title">💾 选择存档槽位</h3><p class="modal-hint">选择一个槽位来保存你的冒险</p><div class="modal-actions">' + slotsHtml + '</div></div>';
    document.body.appendChild(overlay);

    var initBtns = overlay.querySelectorAll(".slot-btn");
    for (var j = 0; j < initBtns.length; j++) {
      initBtns[j].onclick = (function(slot) {
        return function() {
          if (saveMap[slot] && !confirm("存档 " + slot + " 已有记录，确定覆盖？")) return;
          self.game.save(slot);
          overlay.remove();
          onDone();
        };
      })(parseInt(initBtns[j].dataset.slot));
    }
  }

  // ========== 结局画面 ==========

  renderEnding(state) {
    var choicesEl = document.getElementById("choices-area");
    var microEl = document.getElementById("micro-area");
    if (choicesEl) choicesEl.innerHTML = "";
    if (microEl) microEl.innerHTML = "";

    var a = state.attributes;
    var labels = { design: "设计能力", stamina: "体力", mentality: "心态", social: "社交", knowledge: "学识" };
    var summaryHtml = "";
    var labelKeys = Object.keys(labels);
    for (var i = 0; i < labelKeys.length; i++) {
      var key = labelKeys[i], val = a[key], label = labels[key];
      var star = val >= 80 ? ' ★' : val >= 60 ? ' ☆' : '';
      summaryHtml += '<div class="ending-stat"><span class="ending-stat-label">' + label + '</span><span class="ending-stat-val">' + Math.round(val) + star + '</span></div>';
    }

    var statusEffects = state.statusEffects;
    var statusText = "";
    for (var j = 0; j < statusEffects.length; j++) {
      if (j > 0) statusText += "、";
      statusText += statusEffects[j].label;
    }
    if (!statusText) statusText = "无特殊状态";

    var el = document.getElementById("scene-area");
    el.innerHTML = el.innerHTML + '<div class="ending-screen"><h2 class="ending-title">感谢体验</h2><p class="ending-subtitle">' + state.playerName + '的建筑学之旅暂告一段落</p><div class="ending-summary"><h4>最终状态</h4>' + summaryHtml + '<div class="ending-stat"><span class="ending-stat-label">余额</span><span class="ending-stat-val">¥' + state.balance + '</span></div><div class="ending-stat"><span class="ending-stat-label">理想值</span><span class="ending-stat-val">' + state.idealValue + '</span></div><div class="ending-stat"><span class="ending-stat-label">就读院校</span><span class="ending-stat-val">' + state.schoolName + '</span></div><div class="ending-stat"><span class="ending-stat-label">特殊状态</span><span class="ending-stat-val">' + statusText + '</span></div></div><button class="menu-btn primary" id="btn-ending-menu">返回主菜单</button></div>';
    document.getElementById("btn-ending-menu").onclick = this.returnToMenu.bind(this);
  }

  // ========== 选项点击 ==========

  onChoiceClick(choice) {
    var self = this;
    this.closeMicroModal();

    if (choice.narrative) {
      var sceneArea = document.getElementById("scene-area");
      var text = this.game.resolvePlaceholders(choice.narrative);
      sceneArea.innerHTML = sceneArea.innerHTML + '<p class="narrative-result">' + text + '</p>';
    }

    this.game.snapshotState();

    var choicesEl = document.getElementById("choices-area");
    var microEl = document.getElementById("micro-area");
    if (choicesEl) choicesEl.innerHTML = "";
    if (microEl) microEl.innerHTML = "";

    // 显示"继续"按钮，玩家阅读叙事文字后点击进入回合结算
    var continueBtn = document.createElement("button");
    continueBtn.className = "choice-btn continue-btn";
    continueBtn.textContent = "继续 ▶";
    continueBtn.onclick = function() {
      self.game.handleChoice(choice);
      var diff = self.game.getStateDiff();
      self.renderAttrBar(self.game.state);
      if (choicesEl) choicesEl.innerHTML = "";
      self.showRoundSummary(diff, self.continueToNextScene.bind(self));
    };
    if (choicesEl) choicesEl.appendChild(continueBtn);
  }

  continueToNextScene() {
    var self = this;
    var sceneArea = document.getElementById("scene-area");
    sceneArea.classList.add("scene-transition-out");
    setTimeout(function() {
      var scene = self.game.scenes.find(function(s) { return s.id === self.game.state.currentSceneId; });
      if (scene) {
        self.renderScene(scene, self.game.state);
      } else {
        self.showMessage("剧情好像断了……没有找到场景 " + self.game.state.currentSceneId);
      }
      sceneArea.classList.remove("scene-transition-out");
      sceneArea.classList.add("scene-transition-in");
      setTimeout(function() { sceneArea.classList.remove("scene-transition-in"); }, 400);
    }, 300);
  }

  // ========== 状态栏按钮 ==========

  onSaveClick() { this.closeMicroModal(); this.showSavePicker(); }
  onLoadClick() { this.closeMicroModal(); this.showLoadPicker(); }

  onMenuClick() {
    this.closeMicroModal();
    if (confirm("确定返回主菜单？未存档的进度将丢失。")) this.returnToMenu();
  }

  returnToMenu() { var m = new MenuMode(); m.start(this.container.id); }

  showMessage(msg) { var el = document.getElementById("scene-area"); if (el) el.innerHTML = '<p class="error-message">' + msg + '</p>'; }

  goToScene(sceneId) {
    var scene = this.game.scenes.find(function(s) { return s.id === sceneId; });
    if (scene) { this.game.state.currentSceneId = sceneId; this.renderScene(scene, this.game.state); }
  }
}

window.Renderer = Renderer;
