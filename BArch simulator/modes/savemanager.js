// modes/savemanager.js — 存档管理 UI
// 职责：可复用的存档管理界面，支持 manage/save/load 三种模式

class SaveManager {
  constructor() {
    this.container = null;
    this.game = null;
    this.mode = "manage";
    this.onLoad = null;
    this.onBack = null;
  }

  show(containerId, options) {
    options = options || {};
    this.container = document.getElementById(containerId);
    this.mode = options.mode || "manage";
    this.game = options.game || new Game();
    this.onLoad = options.onLoad || null;
    this.onBack = options.onBack || null;
    this.render();
  }

  render() {
    const saves = this.game.listSaves();
    const saveMap = {};
    saves.forEach(function(s) { saveMap[s.slot] = s; });

    var title, hint;
    if (this.mode === "save") {
      title = "保存游戏";
      hint = "选择一个存档位保存当前进度";
    } else if (this.mode === "load") {
      title = "读取存档";
      hint = "选择一个存档继续游戏";
    } else {
      title = "存档管理";
      hint = "管理你的游戏存档";
    }

    var slotsHtml = "";
    for (var slot = 1; slot <= 3; slot++) {
      var data = saveMap[slot];
      slotsHtml += this.renderSlot(slot, data);
    }

    var backLabel = this.mode === "manage" ? "返回主菜单" : "取消";

    this.container.innerHTML =
      '<div class="menu-screen">' +
        '<div class="menu-logo">' +
          '<h2 class="menu-title">' + title + '</h2>' +
          '<p class="menu-subtitle" style="font-size:0.85rem;margin-top:8px;">' + hint + '</p>' +
        '</div>' +
        '<div class="saves-list">' + slotsHtml + '</div>' +
        '<div class="menu-actions">' +
          '<button class="menu-btn" id="btn-savemgr-back">' + backLabel + '</button>' +
        '</div>' +
      '</div>';

    document.getElementById("btn-savemgr-back").onclick = this.handleBack.bind(this);
    this.bindSlotButtons(saveMap);
  }

  renderSlot(slot, data) {
    if (!data) {
      return '<div class="save-item"><span class="save-slot">存档 ' + slot + '</span><span class="save-info" style="color:#aaa;">空</span></div>';
    }

    var date = new Date(data.timestamp).toLocaleString("zh-CN");
    var sceneLabel = data.scene || "未知";

    var actionsHtml = "";
    if (this.mode === "manage") {
      actionsHtml = '<button class="save-action-btn load-btn" data-slot="' + slot + '" data-action="load">读取</button>' +
                    '<button class="save-delete-btn" data-slot="' + slot + '" data-action="delete">删除</button>';
    } else if (this.mode === "save") {
      actionsHtml = '<button class="save-action-btn save-btn" data-slot="' + slot + '" data-action="save">覆盖保存</button>';
    } else if (this.mode === "load") {
      actionsHtml = '<button class="save-action-btn load-btn" data-slot="' + slot + '" data-action="load">读取</button>';
    }

    return '<div class="save-item">' +
             '<span class="save-slot">存档 ' + slot + '</span>' +
             '<span class="save-info">' + date + ' — ' + sceneLabel + '</span>' +
             actionsHtml +
           '</div>';
  }

  bindSlotButtons(saveMap) {
    var self = this;

    // Save mode: empty slots should also be clickable (first-time save)
    if (this.mode === "save") {
      for (var slot = 1; slot <= 3; slot++) {
        if (!saveMap[slot]) {
          var items = this.container.querySelectorAll(".save-item");
          items.forEach(function(item) {
            var slotSpan = item.querySelector(".save-slot");
            if (slotSpan && slotSpan.textContent === "存档 " + slot) {
              var infoSpan = item.querySelector(".save-info");
              if (infoSpan && infoSpan.textContent.trim() === "空") {
                infoSpan.innerHTML = '<button class="save-action-btn save-btn" data-slot="' + slot + '" data-action="save">保存到此</button>';
                infoSpan.style.color = "";
              }
            }
          });
        }
      }
    }

    // Bind all action buttons
    this.container.querySelectorAll(".save-action-btn, .save-delete-btn").forEach(function(btn) {
      btn.onclick = function(e) {
        e.stopPropagation();
        var slot = parseInt(btn.dataset.slot);
        var action = btn.dataset.action || (btn.classList.contains("save-delete-btn") ? "delete" : "save");

        if (action === "delete") {
          if (confirm("确定删除存档 " + slot + "？此操作不可恢复。")) {
            self.game.deleteSave(slot);
            self.render();
          }
        } else if (action === "save") {
          if (saveMap[slot] && !confirm("存档 " + slot + " 已有记录，确定覆盖？")) return;
          var ok = self.game.save(slot);
          if (ok) {
            self.render();
          } else {
            alert("保存失败，请重试。");
          }
        } else if (action === "load") {
          if (self.onLoad) {
            self.onLoad(slot);
          }
        }
      };
    });
  }

  handleBack() {
    if (this.onBack) {
      this.onBack();
    }
  }
}

window.SaveManager = SaveManager;
