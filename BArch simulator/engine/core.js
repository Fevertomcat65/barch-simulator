// engine/core.js — 核心调度器
// 职责：状态管理、游戏初始化、存档、场景流转
// 不包含任何剧情内容、不读写 DOM

class Game {
  constructor() {
    this.state = null;
    this.scenes = window.GAME_DATA.scenes;
    this.onStateChange = null;
    this._snapshot = null; // 选择前的状态快照，用于回合结算弹窗
  }

  // ========== 初始化 ==========

  init(options) {
    options = options || {};
    var names = window.GAME_DATA.names;
    var npcs = window.GAME_DATA.npcs;
    var background = options.backgroundName
      ? this.findBackground(options.backgroundName)
      : this.randomBackground();
    var schoolTier = this.randomSchoolTier();
    var schoolName = this.pickSchoolName(schoolTier);

    this.state = {
      playerName: options.playerName || this.generatePlayerName(names),
      background: background.name,
      schoolTier: schoolTier,
      schoolName: schoolName,

      attributes: {
        design: 10 + (background.attr.design || 0),
        stamina: 20 + (background.attr.stamina || 0),
        mentality: 20 + (background.attr.mentality || 0),
        social: 10 + (background.attr.social || 0),
        knowledge: 10 + (background.attr.knowledge || 0)
      },

      balance: background.income * 2,
      monthlyIncome: background.income,

      idealValue: 0,

      semester: "入学前",
      round: 0,
      currentSceneId: "intro_01",
      currentSaveSlot: null,

      npcs: {
        idealMentor:  this.pickRandomNpc(npcs.idealMentors),
        realMentor:   this.pickRandomNpc(npcs.realMentors),
        techMentor:   this.pickRandomNpc(npcs.techMentors),
        theoryMentor: this.pickRandomNpc(npcs.theoryMentors),
        friend:       this.pickRandomNpc(npcs.friends),
        rival:        this.pickRandomNpc(npcs.rivals),
        roommate:     this.pickRandomNpc(npcs.roommates),
        love:         null,
        seniorJunior: this.pickRandomNpc(npcs.seniorJuniors)
      },

      flags: [],

      // 本回合已使用的微行动次数
      microActionsThisRound: 0,

      statusEffects: [],
      favors: {}
    };

    for (var i = 0; i < Object.keys(this.state.npcs).length; i++) {
      var key = Object.keys(this.state.npcs)[i];
      var npc = this.state.npcs[key];
      if (npc) {
        this.state.favors[npc.id] = 0;
      }
    }

    // NPC叙事弧线：rival(对手), friend(好友), romance(恋人) 各0-4阶段
    this.state.npcArcs = { rival: 0, friend: 0, romance: 0 };

    this.clampAttributes();
  }

  // ========== 院校档位 → 每回合微行动上限 ==========

  getMicroActionLimit() {
    var tier = this.state.schoolTier;
    if (tier === "S" || tier === "A" || tier === "B") return 1;
    if (tier === "C" || tier === "D") return 2;
    return 3; // E
  }

  canDoMicroAction() {
    return this.state.microActionsThisRound < this.getMicroActionLimit();
  }

  // ========== 随机生成 ==========

  randomBackground() {
    var backgrounds = this.getAllBackgrounds();
    return backgrounds[Math.floor(Math.random() * backgrounds.length)];
  }

  getAllBackgrounds() {
    return [
      { name: "艺术世家", attr: { design: 20, knowledge: 10 }, income: 1200 },
      { name: "理科状元", attr: { knowledge: 20, design: 10, mentality: 10 }, income: 1000 },
      { name: "寒门学子", attr: { mentality: 20, stamina: 10 }, income: 600 },
      { name: "富二代",   attr: { social: 10, mentality: -10 }, income: 2000 },
      { name: "重读生",   attr: { stamina: 20, mentality: -10, knowledge: 10 }, income: 800 },
      { name: "文艺青年", attr: { design: 20, social: 10, knowledge: -10 }, income: 1000 }
    ];
  }

  findBackground(name) {
    return this.getAllBackgrounds().find(function(b) { return b.name === name; }) || this.randomBackground();
  }

  randomSchoolTier() {
    var tiers = ["S", "A", "B", "C", "D", "E"];
    return tiers[Math.floor(Math.random() * tiers.length)];
  }

  getSchoolNames() {
    return {
      S: ["清和大学", "同济大学", "东南大学", "北洋大学", "华南理工", "渝州大学", "哈建工", "西京建筑大学"],
      A: ["江城大学", "金陵大学", "浙东大学", "华中理工", "沪江大学", "湘麓大学"],
      B: ["燕京工业大学", "徽州建工学院", "闽江大学", "中原工学院", "齐鲁理工学院"],
      C: ["鹏城大学", "羊城理工", "琴岛理工", "滇池理工大学", "甬江大学"],
      D: ["鲁班建筑大学", "皖江建筑学院", "松江建工学院", "晋阳理工学院"],
      E: ["沧澜城市学院", "豫章理工学院", "渭水工学院", "陇西建设学院"]
    };
  }

  pickSchoolName(tier) {
    var names = this.getSchoolNames();
    var pool = names[tier] || names["D"];
    return pool[Math.floor(Math.random() * pool.length)];
  }

  getSchoolLabel(tier) {
    var labels = { S: "老八校", A: "985", B: "211", C: "双一流", D: "一本", E: "二本" };
    return labels[tier] || tier;
  }

  generatePlayerName(names) {
    var surname = names.surnames[Math.floor(Math.random() * names.surnames.length)];
    var allChars = [];
    for (var i = 0; i < Object.values(names.givenNameChars).length; i++) {
      var category = Object.values(names.givenNameChars)[i];
      for (var j = 0; j < category.length; j++) {
        allChars.push(category[j]);
      }
    }
    var isDouble = Math.random() > 0.3;
    if (isDouble) {
      var c1 = allChars[Math.floor(Math.random() * allChars.length)];
      var c2 = allChars[Math.floor(Math.random() * allChars.length)];
      return surname + c1 + c2;
    }
    return surname + allChars[Math.floor(Math.random() * allChars.length)];
  }

  pickRandomNpc(pool) {
    if (!pool || pool.length === 0) return null;
    var npc = pool[Math.floor(Math.random() * pool.length)];
    var copy = {};
    for (var k in npc) { copy[k] = npc[k]; }
    return copy;
  }

  // ========== 属性管理 ==========

  clampAttributes() {
    var attrs = this.state.attributes;
    for (var i = 0; i < Object.keys(attrs).length; i++) {
      var key = Object.keys(attrs)[i];
      attrs[key] = Math.max(0, Math.min(100, attrs[key]));
    }
    this.state.idealValue = Math.max(-100, Math.min(100, this.state.idealValue));
  }

  // ========== 场景流转 ==========

  advanceToScene(sceneId) {
    this.state.currentSceneId = sceneId;
    this.state.round++;
    this.state.microActionsThisRound = 0; // 重置本回合微行动计数
    // 同步场景的学期信息
    var scene = this.scenes.find(function(s) { return s.id === sceneId; });
    if (scene && scene.semester) {
      this.state.semester = scene.semester;
    }
    if (this.onStateChange) this.onStateChange(this.state);
  }

  // ========== 状态快照（用于回合结算弹窗） ==========

  snapshotState() {
    var a = this.state.attributes;
    this._snapshot = {
      attributes: { design: a.design, stamina: a.stamina, mentality: a.mentality, social: a.social, knowledge: a.knowledge },
      balance: this.state.balance,
      idealValue: this.state.idealValue
    };
  }

  getStateDiff() {
    if (!this._snapshot) return null;
    var a = this.state.attributes;
    var s = this._snapshot;
    var diff = { attrs: {}, balance: 0, ideal: 0, hasChange: false };
    var labels = ["design", "stamina", "mentality", "social", "knowledge"];
    for (var i = 0; i < labels.length; i++) {
      var key = labels[i];
      var delta = a[key] - s.attributes[key];
      if (delta !== 0) {
        diff.attrs[key] = delta;
        diff.hasChange = true;
      }
    }
    diff.balance = this.state.balance - s.balance;
    diff.ideal = this.state.idealValue - s.idealValue;
    if (diff.balance !== 0 || diff.ideal !== 0) diff.hasChange = true;
    this._snapshot = null;
    return diff;
  }

  // ========== 选择处理 ==========

  handleChoice(choice) {
    if (choice.effects) {
      this.applyEffects(choice.effects);
    }
    if (choice.next) {
      this.advanceToScene(choice.next);
    }
  }

  applyEffects(effects) {
    var attrs = this.state.attributes;
    var attrMap = {
      "design": "design",
      "stamina": "stamina",
      "mentality": "mentality",
      "social": "social",
      "knowledge": "knowledge"
    };

    var keys = Object.keys(effects);
    for (var i = 0; i < keys.length; i++) {
      var key = keys[i];
      var value = effects[key];
      if (attrMap[key] !== undefined) {
        attrs[attrMap[key]] += value;
      } else if (key === "idealValue" || key === "ideal") {
        this.state.idealValue += value;
      } else if (key === "balance" || key === "money") {
        this.state.balance += value;
      } else if (key === "flag") {
        if (this.state.flags.indexOf(value) === -1) {
          this.state.flags.push(value);
        }
      } else if (key.indexOf("favor_") === 0) {
        var npcKey = key.replace("favor_", "");
        if (this.state.favors[npcKey] !== undefined) {
          this.state.favors[npcKey] += value;
        }
      } else if (key === "rivalArc") {
        if (this.state.npcArcs) this.state.npcArcs.rival = Math.max(this.state.npcArcs.rival, value);
      } else if (key === "friendArc") {
        if (this.state.npcArcs) this.state.npcArcs.friend = Math.max(this.state.npcArcs.friend, value);
      } else if (key === "romanceArc") {
        if (this.state.npcArcs) this.state.npcArcs.romance = Math.max(this.state.npcArcs.romance, value);
      }
    }

    this.clampAttributes();
    this.checkChainReactions();
  }

  // ========== 连锁反应 ==========

  checkChainReactions() {
    var s = this.state;
    var a = s.attributes;
    s.statusEffects = [];

    if (a.stamina < 30) s.statusEffects.push({ id: "exhaustion", label: "过度疲劳", desc: "设计增速降低，部分社交选项锁定" });
    if (a.stamina < 15) s.statusEffects.push({ id: "breakdown_physical", label: "身体透支", desc: "体力严重不足" });
    if (a.mentality < 30) s.statusEffects.push({ id: "low_mood", label: "情绪低谷", desc: "社交选项锁定，学识增长减慢" });
    if (a.mentality < 15) s.statusEffects.push({ id: "crisis", label: "精神危机", desc: "需要紧急处理" });
    if (a.mentality <= 0) s.statusEffects.push({ id: "burnout", label: "崩溃", desc: "游戏结束" });
    if (a.design > 80 && a.mentality < 20) s.statusEffects.push({ id: "genius_mad", label: "天才与疯子", desc: "作品惊艳但精神濒危" });
    if (s.balance < 200) s.statusEffects.push({ id: "tight_money", label: "经济紧张", desc: "只能买最便宜的材料" });
    if (s.balance <= 0) s.statusEffects.push({ id: "broke", label: "身无分文", desc: "必须打工" });
    if (a.social > 80 && a.design < 30) s.statusEffects.push({ id: "social_star", label: "社交明星", desc: "转行选项解锁" });
    if (a.knowledge > 80 && a.design > 60) s.statusEffects.push({ id: "dual_master", label: "理论实践双修", desc: "第三条路解锁" });
    if (a.design <= 0) s.statusEffects.push({ id: "design_lost", label: "设计失格", desc: "强制转行" });

    if (this.onStateChange) this.onStateChange(s);
  }

  // ========== 课余微行动（分类+加权随机事件） ==========

  getMicroCategories() {
    return this.microEventCategories;
  }

  canDoMicroCategory(categoryId) {
    // 检查本回合是否还有行动次数
    if (!this.canDoMicroAction()) return false;
    return true;
  }

  doMicroCategory(categoryId) {
    if (!this.canDoMicroCategory(categoryId)) return null;

    var category = this.microEventCategories[categoryId];
    if (!category || !category.events || category.events.length === 0) return null;

    var totalWeight = 0;
    for (var i = 0; i < category.events.length; i++) {
      totalWeight += category.events[i].weight || 1;
    }
    var roll = Math.random() * totalWeight;
    var picked = category.events[0];
    for (var j = 0; j < category.events.length; j++) {
      roll -= category.events[j].weight || 1;
      if (roll <= 0) {
        picked = category.events[j];
        break;
      }
    }

    if (picked.effects) {
      this.applyEffects(picked.effects);
    }

    this.state.microActionsThisRound++;

    this.clampAttributes();
    this.checkChainReactions();

    if (this.onStateChange) this.onStateChange(this.state);

    return picked;
  }

  // ========== 存档 ==========

  save(slot) {
    var key = 'barch_save_' + slot;
    this.state.currentSaveSlot = slot;
    var data = {
      version: 1,
      timestamp: Date.now(),
      state: this.state
    };
    try {
      localStorage.setItem(key, JSON.stringify(data));
      return true;
    } catch (e) {
      console.error("存档失败:", e);
      return false;
    }
  }

  load(slot) {
    var key = 'barch_save_' + slot;
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return false;
      var data = JSON.parse(raw);
      if (data.version !== 1) return false;
      this.state = data.state;
      this.state.currentSaveSlot = slot;
      if (this.onStateChange) this.onStateChange(this.state);
      return true;
    } catch (e) {
      console.error("读档失败:", e);
      return false;
    }
  }

  listSaves() {
    var saves = [];
    for (var i = 1; i <= 3; i++) {
      var raw = localStorage.getItem('barch_save_' + i);
      if (raw) {
        try {
          var data = JSON.parse(raw);
          saves.push({ slot: i, timestamp: data.timestamp, scene: data.state ? data.state.currentSceneId : null });
        } catch (e) { /* ignore corrupt */ }
      }
    }
    return saves;
  }

  deleteSave(slot) {
    localStorage.removeItem('barch_save_' + slot);
  }

  // ========== 占位符替换 ==========

  resolvePlaceholders(text, npcArc) {
    if (!text) return text;
    var npcs = this.state.npcs;
    var replacements = {
      "{PlayerName}": this.state.playerName || "[你]",
      "{friend_name}": (npcs.friend && npcs.friend.name) || "[挚友]",
      "{rival_name}": (npcs.rival && npcs.rival.name) || "[对手]",
      "{roommate_name}": (npcs.roommate && npcs.roommate.name) || "[室友]",
      "{ideal_mentor}": (npcs.idealMentor && npcs.idealMentor.name) || "[导师]",
      "{ideal_mentor_name}": (npcs.idealMentor && npcs.idealMentor.name) || "[导师]",
      "{real_mentor}": (npcs.realMentor && npcs.realMentor.name) || "[导师]",
      "{real_mentor_name}": (npcs.realMentor && npcs.realMentor.name) || "[导师]",
      "{mentor_name}": (npcs.idealMentor && npcs.idealMentor.name) || "[导师]",
      "{tech_mentor}": (npcs.techMentor && npcs.techMentor.name) || "[导师]",
      "{theory_mentor}": (npcs.theoryMentor && npcs.theoryMentor.name) || "[导师]",
      "{school_name}": this.state.schoolName || "[某大学]",
      "{school_tier}": this.getSchoolLabel(this.state.schoolTier) || "[院校]"
    };

    // NPC弧线门控：如果场景要求特定弧线阶段但NPC未达到，降级为泛称
    if (npcArc && this.state.npcArcs) {
      var arcs = this.state.npcArcs;
      if (npcArc.rival && arcs.rival < npcArc.rival) {
        replacements["{rival_name}"] = "[同学]";
      }
      if (npcArc.friend && arcs.friend < npcArc.friend) {
        replacements["{friend_name}"] = "[同学]";
      }
      if (npcArc.romance && arcs.romance < npcArc.romance) {
        replacements["{love_name}"] = "[某人]";
      }
    }

    var result = text;
    var placeholderKeys = Object.keys(replacements);
    for (var i = 0; i < placeholderKeys.length; i++) {
      var placeholder = placeholderKeys[i];
      var value = replacements[placeholder];
      result = result.split(placeholder).join(value);
    }
    return result;
  }
}

// microEventCategories 数据定义
Object.defineProperty(Game.prototype, 'microEventCategories', {
  value: {
    work: {
      label: "打工兼职",
      icon: "💼",
      events: [
        { weight: 3, text: "帮教授做项目，赚了¥300外快。教授还夸你认真。", effects: { balance: 300, mentality: 3 } },
        { weight: 3, text: "在设计院打杂一天，虽然累但赚了¥200。", effects: { balance: 200, stamina: -3 } },
        { weight: 2, text: "接了一个简单的CAD描图活，赚了¥150。", effects: { balance: 150, knowledge: 2 } },
        { weight: 1, text: "遇到黑中介，白干一周还被扣了¥200押金。", effects: { balance: -200, mentality: -8 } },
        { weight: 1, text: "做工地的活，体力不支差点晕倒，只赚到¥100。", effects: { balance: 100, stamina: -8, mentality: -3 } }
      ]
    },
    study: {
      label: "自习充电",
      icon: "📚",
      events: [
        { weight: 3, text: "泡了一天图书馆，读了一本建筑理论经典，思路大开。", effects: { knowledge: 5, mentality: 2 } },
        { weight: 3, text: "在图书馆遇到{friend_name}，一起讨论了方案，收获不少。", effects: { knowledge: 3, social: 3 } },
        { weight: 2, text: "在资料室翻到一本绝版图册，临摹了几张经典平面。", effects: { knowledge: 3, design: 3 } },
        { weight: 1, text: "书没读进去几页，趴在桌上睡了一下午。", effects: { stamina: 3 } },
        { weight: 1, text: "读了一本建筑批判的书，越读越怀疑人生。", effects: { knowledge: 3, mentality: -5, ideal: -3 } }
      ]
    },
    social: {
      label: "社交活动",
      icon: "🎉",
      events: [
        { weight: 3, text: "约{friend_name}吃了顿饭，聊了很多设计之外的事，心情舒畅。", effects: { social: 5, mentality: 3, balance: -50 } },
        { weight: 2, text: "参加了系里的沙龙，认识了几位学长学姐，了解了更多行业信息。", effects: { social: 5, knowledge: 2 } },
        { weight: 2, text: "和室友们在宿舍涮火锅，笑到脸疼。", effects: { social: 3, mentality: 5, balance: -30 } },
        { weight: 1, text: "社交场合遇到{rival_name}，被怼得说不出话。", effects: { social: 2, mentality: -5 } },
        { weight: 1, text: "请客吃饭花超了，接下来又得吃泡面了。", effects: { balance: -150, social: 3 } }
      ]
    },
    create: {
      label: "画图创作",
      icon: "✏️",
      events: [
        { weight: 3, text: "熬夜画了一张自己很满意的速写，越画越兴奋。", effects: { design: 5, stamina: -3, mentality: 3 } },
        { weight: 3, text: "做了一个小小的概念模型，手感意外地好。", effects: { design: 5, stamina: -3 } },
        { weight: 2, text: "尝试了新的表现技法，画废了几张纸但学到了新东西。", effects: { design: 3, knowledge: 2, stamina: -3 } },
        { weight: 1, text: "画到凌晨三点，第二天困得睁不开眼。", effects: { design: 3, stamina: -8 } },
        { weight: 1, text: "越画越不满意自己的水平，把整本草稿撕了。", effects: { design: 2, mentality: -8, stamina: -5 } }
      ]
    },
    exercise: {
      label: "运动锻炼",
      icon: "🏃",
      events: [
        { weight: 3, text: "去操场跑了几圈，出了一身汗，整个人都活过来了。", effects: { stamina: 8, mentality: 3 } },
        { weight: 2, text: "打了场篮球，和球场上的同学混熟了。", effects: { stamina: 5, social: 3 } },
        { weight: 2, text: "去游泳馆游了一小时，回宿舍倒头就睡——睡得特别好。", effects: { stamina: 5, mentality: 3 } },
        { weight: 1, text: "运动过度扭了脚踝，接下来几天走路都一瘸一拐。", effects: { stamina: -3, mentality: -3 } },
        { weight: 1, text: "本来想去运动，走到操场又折返了——太累了。", effects: { mentality: -2 } }
      ]
    },
    rest: {
      label: "休息放松",
      icon: "😴",
      events: [
        { weight: 3, text: "睡了一个难得的好觉，醒来觉得世界都明亮了。", effects: { stamina: 5, mentality: 5 } },
        { weight: 3, text: "傍晚去湖边散了散步，脑子里乱糟糟的想法慢慢清晰了。", effects: { mentality: 5, design: 2 } },
        { weight: 2, text: "窝在宿舍看了一部建筑纪录片，轻松又充实。", effects: { mentality: 3, knowledge: 2 } },
        { weight: 1, text: "本来打算早睡的，刷手机刷到凌晨两点。", effects: { stamina: -3, mentality: -2 } },
        { weight: 1, text: "给妈妈打了电话，听到家里一切都好，莫名想哭。", effects: { mentality: 3, ideal: 3 } }
      ]
    }
  },
  writable: false,
  configurable: false
});

window.Game = Game;
