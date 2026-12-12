/**
 * game.js
 * 2Dバトルアリーナ物理エンジン・AIステップ実行ランナー・Blocklyワークスペース統合
 */

(function () {
  // ---------------------------------------------------------------------------
  // 定数・設定
  // ---------------------------------------------------------------------------
  const CANVAS_W = 680;
  const CANVAS_H = 440;
  const WALL_THICKNESS = 16;

  // 戦車パラメータ
  const TANK_RADIUS = 18;
  const TANK_SPEED = 2.0;           // 1フレームあたりの移動速度(px)
  const TANK_TURN_SPEED = 3.2;      // 1フレームあたりの回転速度(度)
  const MOVE_STEP_FRAMES = 14;      // 「前へ進む/後ろへ下がる」1回分の持続フレーム数
  const SIGHT_FOV_DEG = 65;         // 前方視界の扇角（度）
  const SIGHT_RANGE = 420;          // 視界の最大距離(px)
  const WALL_SENSE_DIST = 44;       // 「正面に壁があるか？」の検知距離(px)

  // 弾パラメータ
  const BULLET_SPEED = 6.2;
  const BULLET_RADIUS = 5;
  const MAX_ACTIVE_BULLETS = 2;     // 各戦車の画面内同時最大弾数
  const FIRE_COOLDOWN_MS = 1000;    // 発射クールダウン(1秒)

  // 安全実行ガード
  const MAX_STEPS_PER_TICK = 200;

  // ---------------------------------------------------------------------------
  // サンプルプログラム XML プリセット
  // ---------------------------------------------------------------------------
  const PRESET_XML = {
    // パトロール＆狙撃型：敵が見えたら撃つ、壁に当たったら回転、普段は前進しながら索敵
    scout: `
      <xml xmlns="https://developers.google.com/blockly/xml">
        <block type="tank_on_enemy_spotted" x="20" y="20">
          <statement name="DO">
            <block type="tank_if">
              <value name="COND">
                <block type="tank_can_fire"></block>
              </value>
              <statement name="DO">
                <block type="tank_fire"></block>
              </statement>
            </block>
          </statement>
        </block>
        <block type="tank_on_wall_hit" x="20" y="160">
          <statement name="DO">
            <block type="tank_move_backward">
              <next>
                <block type="tank_turn_right">
                  <field name="ANGLE">90</field>
                </block>
              </next>
            </block>
          </statement>
        </block>
        <block type="tank_forever" x="20" y="300">
          <statement name="DO">
            <block type="tank_if_else">
              <value name="COND">
                <block type="tank_is_wall_ahead"></block>
              </value>
              <statement name="DO">
                <block type="tank_turn_right">
                  <field name="ANGLE">45</field>
                </block>
              </statement>
              <statement name="ELSE">
                <block type="tank_move_forward">
                  <next>
                    <block type="tank_turn_left">
                      <field name="ANGLE">30</field>
                    </block>
                  </next>
                </block>
              </statement>
            </block>
          </statement>
        </block>
      </xml>
    `,

    // 回転サーチ砲台型：見回して敵が見えたら撃つ、時々場所を変える
    turret: `
      <xml xmlns="https://developers.google.com/blockly/xml">
        <block type="tank_on_enemy_spotted" x="20" y="20">
          <statement name="DO">
            <block type="tank_fire"></block>
          </statement>
        </block>
        <block type="tank_on_wall_hit" x="20" y="130">
          <statement name="DO">
            <block type="tank_turn_left">
              <field name="ANGLE">90</field>
            </block>
          </statement>
        </block>
        <block type="tank_forever" x="20" y="250">
          <statement name="DO">
            <block type="tank_if_else">
              <value name="COND">
                <block type="tank_can_see_enemy"></block>
              </value>
              <statement name="DO">
                <block type="tank_fire"></block>
              </statement>
              <statement name="ELSE">
                <block type="tank_turn_right">
                  <field name="ANGLE">30</field>
                  <next>
                    <block type="tank_move_forward"></block>
                  </next>
                </block>
              </statement>
            </block>
          </statement>
        </block>
      </xml>
    `,

    // 追跡ハンター型：敵のいる方向（角度）と距離センサーを使って賢く追い詰める
    hunter: `
      <xml xmlns="https://developers.google.com/blockly/xml">
        <block type="tank_on_enemy_spotted" x="20" y="20">
          <statement name="DO">
            <block type="tank_if">
              <value name="COND">
                <block type="tank_can_fire"></block>
              </value>
              <statement name="DO">
                <block type="tank_fire"></block>
              </statement>
            </block>
          </statement>
        </block>
        <block type="tank_on_wall_hit" x="20" y="160">
          <statement name="DO">
            <block type="tank_move_backward">
              <next>
                <block type="tank_turn_right">
                  <field name="ANGLE">90</field>
                </block>
              </next>
            </block>
          </statement>
        </block>
        <block type="tank_forever" x="20" y="300">
          <statement name="DO">
            <block type="tank_if_else">
              <value name="COND">
                <block type="tank_is_wall_ahead"></block>
              </value>
              <statement name="DO">
                <block type="tank_turn_right">
                  <field name="ANGLE">90</field>
                </block>
              </statement>
              <statement name="ELSE">
                <block type="tank_if_else">
                  <value name="COND">
                    <block type="tank_compare">
                      <field name="OP">GT</field>
                      <value name="A">
                        <block type="tank_enemy_angle"></block>
                      </value>
                      <value name="B">
                        <block type="tank_number">
                          <field name="NUM">15</field>
                        </block>
                      </value>
                    </block>
                  </value>
                  <statement name="DO">
                    <block type="tank_turn_right">
                      <field name="ANGLE">30</field>
                    </block>
                  </statement>
                  <statement name="ELSE">
                    <block type="tank_if_else">
                      <value name="COND">
                        <block type="tank_compare">
                          <field name="OP">LT</field>
                          <value name="A">
                            <block type="tank_enemy_angle"></block>
                          </value>
                          <value name="B">
                            <block type="tank_number">
                              <field name="NUM">-15</field>
                            </block>
                          </value>
                        </block>
                      </value>
                      <statement name="DO">
                        <block type="tank_turn_left">
                          <field name="ANGLE">30</field>
                        </block>
                      </statement>
                      <statement name="ELSE">
                        <block type="tank_move_forward"></block>
                      </statement>
                    </block>
                  </statement>
                </block>
              </statement>
            </block>
          </statement>
        </block>
      </xml>
    `
  };

  // ---------------------------------------------------------------------------
  // 状態変数
  // ---------------------------------------------------------------------------
  let workspaceP1 = null;
  let workspaceP2 = null;

  const canvas = document.getElementById('battle-canvas');
  const ctx = canvas.getContext('2d');

  let gameState = 'IDLE'; // 'IDLE' | 'RUNNING' | 'PAUSED' | 'ENDED'
  let gameSpeed = 1;      // 1 or 2
  let showSight = true;
  let currentMapType = 'standard';

  let obstacles = [];
  let tanks = [];
  let bullets = [];
  let particles = [];
  let scores = { p1: 0, p2: 0 };

  const DEFAULT_TANK_NAMES = { 1: 'P1 青', 2: 'P2 赤' };
  const PRESET_NAMES = {
    scout: 'パトロール＆狙撃型',
    turret: '回転サーチ砲台型',
    hunter: '追跡ハンター型'
  };
  let tankNames = { 1: DEFAULT_TANK_NAMES[1], 2: DEFAULT_TANK_NAMES[2] };
  let pendingSaveMode = null; // 1 | 2 | 'both'

  let lastFrameTime = performance.now();

  // ---------------------------------------------------------------------------
  // ユーティリティ関数（幾何・当たり判定・レイキャスト）
  // ---------------------------------------------------------------------------
  function degToRad(deg) {
    return (deg * Math.PI) / 180;
  }

  function radToDeg(rad) {
    return (rad * 180) / Math.PI;
  }

  // 角度を -180 〜 +180 に正規化
  function normalizeAngle180(deg) {
    let a = ((deg + 180) % 360 + 360) % 360 - 180;
    return a;
  }

  // 円と矩形の衝突判定
  function circleRectCollide(cx, cy, r, rect) {
    const closestX = Math.max(rect.x, Math.min(cx, rect.x + rect.w));
    const closestY = Math.max(rect.y, Math.min(cy, rect.y + rect.h));
    const dx = cx - closestX;
    const dy = cy - closestY;
    return (dx * dx + dy * dy) < (r * r);
  }

  // 線分(x1,y1)-(x2,y2) と 矩形(rect) の交差判定（視界遮蔽チェック用）
  function lineIntersectsRect(x1, y1, x2, y2, rect) {
    // Liang-Barsky アルゴリズムで高速・正確に判定
    let t0 = 0;
    let t1 = 1;
    const dx = x2 - x1;
    const dy = y2 - y1;

    const checks = [
      [-dx, x1 - rect.x],
      [dx, rect.x + rect.w - x1],
      [-dy, y1 - rect.y],
      [dy, rect.y + rect.h - y1]
    ];

    for (let i = 0; i < 4; i++) {
      const p = checks[i][0];
      const q = checks[i][1];
      if (p === 0) {
        if (q < 0) return false;
      } else {
        const t = q / p;
        if (p < 0) {
          if (t > t1) return false;
          if (t > t0) t0 = t;
        } else {
          if (t < t0) return false;
          if (t < t1) t1 = t;
        }
      }
    }
    return t0 <= t1;
  }

  // 2点間に障害物があるかチェック
  function hasLineOfSight(x1, y1, x2, y2) {
    for (const obs of obstacles) {
      if (lineIntersectsRect(x1, y1, x2, y2, obs)) {
        return false;
      }
    }
    return true;
  }

  // ---------------------------------------------------------------------------
  // マップ・障害物生成
  // ---------------------------------------------------------------------------
  function buildObstacles(mapType) {
    const list = [];
    // 外周の壁
    list.push({ x: 0, y: 0, w: CANVAS_W, h: WALL_THICKNESS, isBorder: true });
    list.push({ x: 0, y: CANVAS_H - WALL_THICKNESS, w: CANVAS_W, h: WALL_THICKNESS, isBorder: true });
    list.push({ x: 0, y: 0, w: WALL_THICKNESS, h: CANVAS_H, isBorder: true });
    list.push({ x: CANVAS_W - WALL_THICKNESS, y: 0, w: WALL_THICKNESS, h: CANVAS_H, isBorder: true });

    if (mapType === 'standard') {
      // 中央と上下にバランスよく配置（初期スポーン地点の射線を適度に遮りつつ動けるマップ）
      list.push({ x: 318, y: 165, w: 44, h: 110 });
      list.push({ x: 180, y: 85, w: 40, h: 85 });
      list.push({ x: 460, y: 270, w: 40, h: 85 });
    } else if (mapType === 'pillars') {
      // 4本の柱
      list.push({ x: 190, y: 100, w: 52, h: 52 });
      list.push({ x: 438, y: 100, w: 52, h: 52 });
      list.push({ x: 190, y: 288, w: 52, h: 52 });
      list.push({ x: 438, y: 288, w: 52, h: 52 });
    } else if (mapType === 'maze') {
      // 迷路風
      list.push({ x: 200, y: 70, w: 32, h: 150 });
      list.push({ x: 448, y: 220, w: 32, h: 150 });
      list.push({ x: 324, y: 160, w: 32, h: 120 });
      list.push({ x: 280, y: 70, w: 120, h: 30 });
      list.push({ x: 280, y: 340, w: 120, h: 30 });
    } else if (mapType === 'random') {
      // ランダム配置（左右のスポーンエリアを避ける）
      const count = 5;
      for (let i = 0; i < count; i++) {
        const w = 36 + Math.floor(Math.random() * 36);
        const h = 40 + Math.floor(Math.random() * 70);
        const x = 165 + Math.floor(Math.random() * (CANVAS_W - 330 - w));
        const y = 45 + Math.floor(Math.random() * (CANVAS_H - 90 - h));
        list.push({ x, y, w, h });
      }
    }

    return list;
  }

  // ---------------------------------------------------------------------------
  // 戦車クラス
  // ---------------------------------------------------------------------------
  class Tank {
    constructor(id, name, x, y, angleDeg, colorMain, colorDark, colorLight) {
      this.id = id;
      this.name = name;
      this.x = x;
      this.y = y;
      this.angle = angleDeg; // 度（0=右, 90=下, 180=左, -90=上）
      this.colorMain = colorMain;
      this.colorDark = colorDark;
      this.colorLight = colorLight;
      this.alive = true;

      // 弾発射クールダウン管理
      this.lastFireTime = -9999;

      // 壁衝突フラグ・相手発射検知フラグ
      this.hitWallFlag = false;
      this.enemyFiredFlag = false;

      // 現在実行中のアクションキュー
      this.actionQueue = [];
      this.currentAction = null;
      this.lastActionLabel = '待機中...';

      // コンパイル済みAIイベントハンドラ
      this.handlers = {
        forever: [],
        onEnemySpotted: [],
        onWallHit: [],
        onEnemyFired: []
      };
    }

    // ブロックから生成されたJSコードを安全にコンパイルしてハンドラを登録
    compileAI(code) {
      this.handlers = {
        forever: [],
        onEnemySpotted: [],
        onWallHit: [],
        onEnemyFired: []
      };

      let stepCount = 0;
      const self = this;

      const api = {
        checkStep: () => {
          stepCount++;
          if (stepCount > MAX_STEPS_PER_TICK) {
            throw new Error('STEP_LIMIT_EXCEEDED');
          }
        },
        onForever: (fn) => {
          self.handlers.forever.push(fn);
        },
        onEnemySpotted: (fn) => {
          self.handlers.onEnemySpotted.push(fn);
        },
        onWallHit: (fn) => {
          self.handlers.onWallHit.push(fn);
        },
        onEnemyFired: (fn) => {
          self.handlers.onEnemyFired.push(fn);
        },
        // アクション命令
        moveForward: () => {
          if (self.actionQueue.length < 4) {
            self.actionQueue.push({
              type: 'MOVE',
              dir: 1,
              framesLeft: MOVE_STEP_FRAMES,
              label: '⬆️ 前へ進む'
            });
          }
        },
        moveBackward: () => {
          if (self.actionQueue.length < 4) {
            self.actionQueue.push({
              type: 'MOVE',
              dir: -1,
              framesLeft: MOVE_STEP_FRAMES,
              label: '⬇️ 後ろへ下がる'
            });
          }
        },
        turnRight: (deg) => {
          if (self.actionQueue.length < 4) {
            self.actionQueue.push({
              type: 'TURN',
              dir: 1,
              remainingDeg: Math.abs(deg),
              label: `↪️ 右へ${deg}度回転`
            });
          }
        },
        turnLeft: (deg) => {
          if (self.actionQueue.length < 4) {
            self.actionQueue.push({
              type: 'TURN',
              dir: -1,
              remainingDeg: Math.abs(deg),
              label: `↩️ 左へ${deg}度回転`
            });
          }
        },
        fire: () => {
          // 発射は即時またはアクションとしてトリガー可能にする
          self.tryFire();
        },
        // センサー命令
        canSeeEnemy: () => self.canSeeEnemy(),
        isWallAhead: () => self.isWallAhead(),
        getEnemyAngle: () => self.getEnemyAngle(),
        getEnemyDistance: () => self.getEnemyDistance(),
        canFire: () => self.canFire()
      };

      try {
        const runner = new Function('api', `"use strict";\n${code}`);
        runner(api);
      } catch (err) {
        console.warn(`Player ${this.id} AI compile warning:`, err);
      }

      // 毎ティック呼び出す安全な評価関数を保持
      this.evaluateTick = () => {
        stepCount = 0;
        try {
          // 1. 「敵を見つけたとき」イベント（視界内に敵がいる場合、最優先で評価）
          if (this.canSeeEnemy() && this.handlers.onEnemySpotted.length > 0) {
            for (const fn of this.handlers.onEnemySpotted) {
              fn();
            }
          }

          // 2. 「壁にぶつかったとき」イベント（衝突直後の場合、現在の移動をキャンセルして優先実行）
          if (this.hitWallFlag && this.handlers.onWallHit.length > 0) {
            this.hitWallFlag = false;
            this.currentAction = null;
            this.actionQueue = [];
            for (const fn of this.handlers.onWallHit) {
              fn();
            }
            return;
          }
          this.hitWallFlag = false;

          // 3. 「相手が弾を撃ったとき」イベント（相手の発射直後に現在の行動をキャンセルして優先実行）
          if (this.enemyFiredFlag && this.handlers.onEnemyFired.length > 0) {
            this.enemyFiredFlag = false;
            this.currentAction = null;
            this.actionQueue = [];
            this.lastActionLabel = '🚨 相手の弾を検知！';
            for (const fn of this.handlers.onEnemyFired) {
              fn();
            }
            return;
          }
          this.enemyFiredFlag = false;

          // 4. アクションキューが空のとき、「ずっと繰り返す（メインループ）」から次の行動を決定
          if (!this.currentAction && this.actionQueue.length === 0) {
            for (const fn of this.handlers.forever) {
              fn();
            }
          }
        } catch (err) {
          if (err.message !== 'STEP_LIMIT_EXCEEDED') {
            console.warn(`Player ${this.id} runtime warning:`, err);
          }
        }
      };
    }

    getEnemy() {
      return tanks.find((t) => t.id !== this.id);
    }

    // センサー：敵との距離
    getEnemyDistance() {
      const enemy = this.getEnemy();
      if (!enemy || !enemy.alive) return 999;
      return Math.round(Math.hypot(enemy.x - this.x, enemy.y - this.y));
    }

    // センサー：敵のいる方向（正面を0度として -180〜+180度）
    getEnemyAngle() {
      const enemy = this.getEnemy();
      if (!enemy || !enemy.alive) return 0;
      const targetDeg = radToDeg(Math.atan2(enemy.y - this.y, enemy.x - this.x));
      return Math.round(normalizeAngle180(targetDeg - this.angle));
    }

    // センサー：正面に敵が見えているか？（前方扇状視界 ＋ 障害物レイキャスト判定）
    canSeeEnemy() {
      const enemy = this.getEnemy();
      if (!enemy || !enemy.alive) return false;

      const dist = Math.hypot(enemy.x - this.x, enemy.y - this.y);
      if (dist > SIGHT_RANGE) return false;

      const relAngle = Math.abs(this.getEnemyAngle());
      if (relAngle > SIGHT_FOV_DEG / 2) return false;

      // 障害物に遮られていないかレイキャスト判定
      return hasLineOfSight(this.x, this.y, enemy.x, enemy.y);
    }

    // センサー：正面に壁があるか？
    isWallAhead() {
      const rad = degToRad(this.angle);
      // 前方の数点をチェック
      for (let d = TANK_RADIUS + 6; d <= WALL_SENSE_DIST; d += 10) {
        const px = this.x + Math.cos(rad) * d;
        const py = this.y + Math.sin(rad) * d;
        for (const obs of obstacles) {
          if (circleRectCollide(px, py, TANK_RADIUS * 0.75, obs)) {
            return true;
          }
        }
      }
      return false;
    }

    // センサー：弾が発射できる状態か？
    canFire() {
      const now = performance.now();
      const activeCount = bullets.filter((b) => b.ownerId === this.id).length;
      const cooldownDone = (now - this.lastFireTime) >= (FIRE_COOLDOWN_MS / gameSpeed);
      return activeCount < MAX_ACTIVE_BULLETS && cooldownDone;
    }

    // 弾を発射する処理
    tryFire() {
      if (!this.alive || !this.canFire()) return false;

      this.lastFireTime = performance.now();
      const rad = degToRad(this.angle);
      const muzzleDist = TANK_RADIUS + 8;
      const bx = this.x + Math.cos(rad) * muzzleDist;
      const by = this.y + Math.sin(rad) * muzzleDist;

      bullets.push({
        ownerId: this.id,
        x: bx,
        y: by,
        vx: Math.cos(rad) * BULLET_SPEED,
        vy: Math.sin(rad) * BULLET_SPEED,
        color: this.colorMain
      });

      // 相手戦車に「相手が弾を撃ったとき」イベントを通知
      const enemy = this.getEnemy();
      if (enemy && enemy.alive) {
        enemy.enemyFiredFlag = true;
      }

      this.lastActionLabel = '🔥 弾を発射！';

      // マズルフラッシュ演出
      spawnParticles(bx, by, '#fbbf24', 8, 2.2);
      return true;
    }

    // 1フレーム分の物理＆AI更新
    update() {
      if (!this.alive) return;

      // AI思考評価
      if (this.evaluateTick) {
        this.evaluateTick();
      }

      // 次のアクションを取り出す
      if (!this.currentAction && this.actionQueue.length > 0) {
        this.currentAction = this.actionQueue.shift();
        if (this.currentAction && this.currentAction.label) {
          this.lastActionLabel = this.currentAction.label;
        }
      }

      // アクション実行
      if (this.currentAction) {
        const act = this.currentAction;
        if (act.type === 'MOVE') {
          const rad = degToRad(this.angle);
          const nx = this.x + Math.cos(rad) * TANK_SPEED * act.dir;
          const ny = this.y + Math.sin(rad) * TANK_SPEED * act.dir;

          if (!this.checkCollisionAt(nx, ny)) {
            this.x = nx;
            this.y = ny;
          } else {
            // 壁や敵戦車にぶつかった
            this.hitWallFlag = true;
            this.lastActionLabel = '💥 壁に衝突！';
            this.currentAction = null;
            return;
          }

          act.framesLeft--;
          if (act.framesLeft <= 0) {
            this.currentAction = null;
          }
        } else if (act.type === 'TURN') {
          const step = Math.min(TANK_TURN_SPEED, act.remainingDeg);
          this.angle = normalizeAngle180(this.angle + step * act.dir);
          act.remainingDeg -= step;
          if (act.remainingDeg <= 0.01) {
            this.currentAction = null;
          }
        }
      }
    }

    checkCollisionAt(nx, ny) {
      // 障害物・外周壁との衝突チェック
      for (const obs of obstacles) {
        if (circleRectCollide(nx, ny, TANK_RADIUS, obs)) {
          return true;
        }
      }
      // 相手戦車との衝突チェック
      const enemy = this.getEnemy();
      if (enemy && enemy.alive) {
        const dist = Math.hypot(enemy.x - nx, enemy.y - ny);
        if (dist < TANK_RADIUS * 2) {
          return true;
        }
      }
      return false;
    }

    // 戦車の描画（キャタピラ・車体・砲塔・視界コーン）
    draw(ctx) {
      if (!this.alive) return;

      // 1. 視界センサーコーン描画
      if (showSight) {
        const seeing = this.canSeeEnemy();
        ctx.save();
        ctx.translate(this.x, this.y);
        ctx.rotate(degToRad(this.angle));

        const halfFov = degToRad(SIGHT_FOV_DEG / 2);
        ctx.beginPath();
        ctx.moveTo(0, 0);
        ctx.arc(0, 0, SIGHT_RANGE, -halfFov, halfFov);
        ctx.closePath();

        if (seeing) {
          ctx.fillStyle = 'rgba(250, 204, 21, 0.22)';
          ctx.strokeStyle = 'rgba(234, 179, 8, 0.7)';
        } else {
          ctx.fillStyle = this.id === 1
            ? 'rgba(59, 130, 246, 0.09)'
            : 'rgba(239, 68, 68, 0.09)';
          ctx.strokeStyle = this.id === 1
            ? 'rgba(59, 130, 246, 0.28)'
            : 'rgba(239, 68, 68, 0.28)';
        }
        ctx.lineWidth = 1.5;
        ctx.fill();
        ctx.stroke();
        ctx.restore();
      }

      // 2. 戦車本体描画
      ctx.save();
      ctx.translate(this.x, this.y);
      ctx.rotate(degToRad(this.angle));

      // 影
      ctx.fillStyle = 'rgba(0, 0, 0, 0.28)';
      ctx.beginPath();
      ctx.roundRect(-18, -16, 36, 36, 6);
      ctx.fill();

      // 左右のキャタピラ
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.roundRect(-18, -18, 36, 7, 3);
      ctx.roundRect(-18, 11, 36, 7, 3);
      ctx.fill();

      // キャタピラの溝模様
      ctx.strokeStyle = '#475569';
      ctx.lineWidth = 1.5;
      for (let tx = -13; tx <= 13; tx += 5) {
        ctx.beginPath();
        ctx.moveTo(tx, -18);
        ctx.lineTo(tx, -11);
        ctx.moveTo(tx, 11);
        ctx.lineTo(tx, 18);
        ctx.stroke();
      }

      // 車体ベース
      ctx.fillStyle = this.colorMain;
      ctx.strokeStyle = this.colorDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.roundRect(-15, -12, 30, 24, 5);
      ctx.fill();
      ctx.stroke();

      // 砲身（バレル）
      ctx.fillStyle = this.colorDark;
      ctx.beginPath();
      ctx.roundRect(4, -3.5, 22, 7, 2);
      ctx.fill();

      // 砲塔（ターレット）
      ctx.fillStyle = this.colorLight;
      ctx.strokeStyle = this.colorDark;
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.arc(0, 0, 9.5, 0, Math.PI * 2);
      ctx.fill();
      ctx.stroke();

      ctx.restore();

      // 3. 頭上ラベル（保存・読込したファイル名を表示）
      ctx.save();
      const rawLabel = (tankNames[this.id] || this.displayName || DEFAULT_TANK_NAMES[this.id]).trim();
      const label = rawLabel.length > 18 ? `${rawLabel.slice(0, 17)}…` : rawLabel;
      ctx.font = 'bold 12px "Hiragino Maru Gothic ProN", "BIZ UDPGothic", sans-serif';
      const textWidth = ctx.measureText(label).width;
      const padX = 7;
      const pillW = textWidth + padX * 2;
      const pillH = 20;

      // 画面端からはみ出さないように座標を調整
      let lx = Math.max(WALL_THICKNESS + pillW / 2 + 2, Math.min(CANVAS_W - WALL_THICKNESS - pillW / 2 - 2, this.x));
      let ly = this.y - 31;
      if (ly - pillH / 2 < WALL_THICKNESS + 2) {
        ly = this.y + 31;
      }

      // 背景ピル
      ctx.fillStyle = 'rgba(15, 23, 42, 0.82)';
      ctx.strokeStyle = this.id === 1 ? '#60a5fa' : '#f87171';
      ctx.lineWidth = 1.5;
      ctx.beginPath();
      ctx.roundRect(lx - pillW / 2, ly - pillH / 2, pillW, pillH, 99);
      ctx.fill();
      ctx.stroke();

      // テキスト
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillStyle = '#ffffff';
      ctx.fillText(label, lx, ly + 0.5);
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // エフェクト（爆発・火花パーティクル）
  // ---------------------------------------------------------------------------
  function spawnParticles(x, y, color, count, speedScale = 1) {
    for (let i = 0; i < count; i++) {
      const angle = Math.random() * Math.PI * 2;
      const speed = (0.8 + Math.random() * 3.5) * speedScale;
      particles.push({
        x,
        y,
        vx: Math.cos(angle) * speed,
        vy: Math.sin(angle) * speed,
        radius: 2 + Math.random() * 4,
        alpha: 1,
        color
      });
    }
  }

  function spawnExplosion(x, y) {
    spawnParticles(x, y, '#ef4444', 24, 1.6);
    spawnParticles(x, y, '#f97316', 20, 1.3);
    spawnParticles(x, y, '#facc15', 16, 1.0);
    spawnParticles(x, y, '#ffffff', 10, 0.7);
  }

  // ---------------------------------------------------------------------------
  // ゲーム初期化・リセット・勝敗判定
  // ---------------------------------------------------------------------------
  function getPlayerFullLabel(playerNum) {
    const custom = tankNames[playerNum];
    const colorText = playerNum === 1 ? '青戦車' : '赤戦車';
    if (custom && custom !== DEFAULT_TANK_NAMES[playerNum]) {
      return `${custom}（${colorText}）`;
    }
    return `プレイヤー${playerNum}（${colorText}）`;
  }

  function initBattleField(regenerateMap = false) {
    if (regenerateMap || obstacles.length === 0) {
      obstacles = buildObstacles(currentMapType);
    }

    const p1 = new Tank(
      1,
      getPlayerFullLabel(1),
      85,
      CANVAS_H / 2,
      0,
      '#2563eb',
      '#1e3a8a',
      '#60a5fa'
    );

    const p2 = new Tank(
      2,
      getPlayerFullLabel(2),
      CANVAS_W - 85,
      CANVAS_H / 2,
      180,
      '#dc2626',
      '#7f1d1d',
      '#f87171'
    );

    tanks = [p1, p2];
    bullets = [];
    particles = [];

    updateStatusBar();
    drawScene();
  }

  // Blocklyワークスペースから両プレイヤーのコードを生成してコンパイル
  function compileBothPlayers() {
    const jsGen = (Blockly.JavaScript || (window.javascript && window.javascript.javascriptGenerator));
    const code1 = jsGen.workspaceToCode(workspaceP1);
    const code2 = jsGen.workspaceToCode(workspaceP2);

    tanks[0].compileAI(code1);
    tanks[1].compileAI(code2);
  }

  function updateStep() {
    // 1. 戦車の更新
    for (const tank of tanks) {
      tank.update();
    }

    // 2. 弾の移動と当たり判定
    for (let i = bullets.length - 1; i >= 0; i--) {
      const b = bullets[i];
      b.x += b.vx;
      b.y += b.vy;

      // 壁・障害物との衝突判定
      let hitObstacle = false;
      for (const obs of obstacles) {
        if (circleRectCollide(b.x, b.y, BULLET_RADIUS, obs)) {
          hitObstacle = true;
          break;
        }
      }

      if (hitObstacle) {
        spawnParticles(b.x, b.y, '#94a3b8', 7, 0.8);
        bullets.splice(i, 1);
        continue;
      }

      // 敵戦車との命中判定（一撃死ルール）
      for (const tank of tanks) {
        if (tank.alive && tank.id !== b.ownerId) {
          const dist = Math.hypot(tank.x - b.x, tank.y - b.y);
          if (dist < TANK_RADIUS + BULLET_RADIUS) {
            // 命中！撃破
            tank.alive = false;
            bullets.splice(i, 1);
            spawnExplosion(tank.x, tank.y);

            const winner = tanks.find((t) => t.id === b.ownerId);
            onMatchFinished(winner, tank);
            return;
          }
        }
      }
    }

    // 3. パーティクルの更新
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      p.x += p.vx;
      p.y += p.vy;
      p.alpha -= 0.028;
      if (p.alpha <= 0) {
        particles.splice(i, 1);
      }
    }
  }

  function onMatchFinished(winner, loser) {
    gameState = 'ENDED';
    if (winner.id === 1) {
      scores.p1++;
    } else {
      scores.p2++;
    }
    updateStatusBar();
    updateButtonsUI();

    // 爆発アニメーションが少し見えるように350ms後に勝敗ポップアップを表示
    setTimeout(() => {
      const overlay = document.getElementById('result-overlay');
      const titleEl = document.getElementById('result-title');
      const detailEl = document.getElementById('result-detail');
      const iconEl = document.getElementById('result-icon');

      iconEl.textContent = winner.id === 1 ? '🟦🏆' : '🟥🏆';
      titleEl.textContent = `${winner.name}の勝利！`;
      titleEl.style.color = winner.id === 1 ? '#1d4ed8' : '#b91c1c';
      detailEl.textContent = `${loser.name}にクリーンヒット！ブロック作戦の大成功です！`;
      overlay.classList.remove('hidden');
    }, 350);
  }

  // ---------------------------------------------------------------------------
  // キャンバス描画処理
  // ---------------------------------------------------------------------------
  function drawScene() {
    ctx.clearRect(0, 0, CANVAS_W, CANVAS_H);

    // 1. 背景グリッド描画
    ctx.fillStyle = '#0f172a';
    ctx.fillRect(0, 0, CANVAS_W, CANVAS_H);

    ctx.strokeStyle = 'rgba(148, 163, 184, 0.12)';
    ctx.lineWidth = 1;
    const gridSize = 40;
    for (let x = 0; x <= CANVAS_W; x += gridSize) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, CANVAS_H);
      ctx.stroke();
    }
    for (let y = 0; y <= CANVAS_H; y += gridSize) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(CANVAS_W, y);
      ctx.stroke();
    }

    // 2. 障害物・外周壁の描画
    for (const obs of obstacles) {
      if (obs.isBorder) {
        ctx.fillStyle = '#334155';
        ctx.fillRect(obs.x, obs.y, obs.w, obs.h);
      } else {
        // 立体感のあるブロック障害物
        ctx.fillStyle = 'rgba(0, 0, 0, 0.35)';
        ctx.fillRect(obs.x + 4, obs.y + 4, obs.w, obs.h);

        ctx.fillStyle = '#64748b';
        ctx.strokeStyle = '#94a3b8';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.roundRect(obs.x, obs.y, obs.w, obs.h, 6);
        ctx.fill();
        ctx.stroke();

        // ハイライト装飾
        ctx.fillStyle = '#475569';
        ctx.fillRect(obs.x + 6, obs.y + 6, obs.w - 12, obs.h - 12);
      }
    }

    // 3. 戦車の描画
    for (const tank of tanks) {
      tank.draw(ctx);
    }

    // 4. 弾の描画
    for (const b of bullets) {
      ctx.save();
      ctx.beginPath();
      ctx.arc(b.x, b.y, BULLET_RADIUS + 2, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(250, 204, 21, 0.35)';
      ctx.fill();

      ctx.beginPath();
      ctx.arc(b.x, b.y, BULLET_RADIUS, 0, Math.PI * 2);
      ctx.fillStyle = '#facc15';
      ctx.strokeStyle = '#ffffff';
      ctx.lineWidth = 1.5;
      ctx.fill();
      ctx.stroke();
      ctx.restore();
    }

    // 5. パーティクルの描画
    for (const p of particles) {
      ctx.save();
      ctx.globalAlpha = Math.max(0, p.alpha);
      ctx.fillStyle = p.color;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.radius, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
  }

  // ---------------------------------------------------------------------------
  // UI ステータス更新＆メインループ
  // ---------------------------------------------------------------------------
  function updateStatusBar() {
    document.getElementById('p1-wins').textContent = `🏆 ${scores.p1}勝`;
    document.getElementById('p2-wins').textContent = `🏆 ${scores.p2}勝`;

    if (tanks.length >= 2) {
      const p1 = tanks[0];
      const p2 = tanks[1];

      const p1Cool = document.getElementById('p1-cooldown');
      const p2Cool = document.getElementById('p2-cooldown');

      if (p1.canFire()) {
        p1Cool.textContent = '🟢 発射OK';
        p1Cool.className = 'ammo-status ready';
      } else {
        p1Cool.textContent = '⏳ チャージ中';
        p1Cool.className = 'ammo-status reloading';
      }

      if (p2.canFire()) {
        p2Cool.textContent = '🟢 発射OK';
        p2Cool.className = 'ammo-status ready';
      } else {
        p2Cool.textContent = '⏳ チャージ中';
        p2Cool.className = 'ammo-status reloading';
      }

      document.getElementById('p1-action-log').textContent = `動き: ${p1.lastActionLabel}`;
      document.getElementById('p2-action-log').textContent = `動き: ${p2.lastActionLabel}`;
    }
  }

  function updateButtonsUI() {
    const btnStart = document.getElementById('btn-start');
    const btnPause = document.getElementById('btn-pause');

    if (gameState === 'RUNNING') {
      btnStart.textContent = '▶️ 対戦中...';
      btnStart.disabled = true;
      btnPause.disabled = false;
      btnPause.textContent = '⏸️ 一時停止';
    } else if (gameState === 'PAUSED') {
      btnStart.textContent = '▶️ 再開する';
      btnStart.disabled = false;
      btnPause.disabled = true;
    } else {
      btnStart.textContent = '▶️ 対戦スタート！';
      btnStart.disabled = false;
      btnPause.disabled = true;
    }
  }

  function gameLoop(now) {
    requestAnimationFrame(gameLoop);

    if (gameState === 'RUNNING' || (gameState === 'ENDED' && particles.length > 0)) {
      const steps = gameState === 'RUNNING' ? gameSpeed : 1;
      for (let s = 0; s < steps; s++) {
        if (gameState === 'RUNNING') {
          updateStep();
        } else {
          // 終了後の爆発パーティクルのみ更新
          for (let i = particles.length - 1; i >= 0; i--) {
            const p = particles[i];
            p.x += p.vx;
            p.y += p.vy;
            p.alpha -= 0.028;
            if (p.alpha <= 0) particles.splice(i, 1);
          }
        }
      }
      updateStatusBar();
      drawScene();
    }

    lastFrameTime = now;
  }

  // ---------------------------------------------------------------------------
  // Blockly ワークスペース初期化・ローカル保存・プリセット読込
  // ---------------------------------------------------------------------------
  const STORAGE_KEY_P1 = 'tank_battle_blockly_p1_v1';
  const STORAGE_KEY_P2 = 'tank_battle_blockly_p2_v1';
  const STORAGE_KEY_NAME_P1 = 'tank_battle_blockly_name_p1_v1';
  const STORAGE_KEY_NAME_P2 = 'tank_battle_blockly_name_p2_v1';

  // ファイル名として安全に使える文字列に整える（拡張子や禁止文字を除去）
  function sanitizeFilename(rawName, fallback) {
    const cleaned = String(rawName || '')
      .trim()
      .replace(/\.(json|xml|tank)$/i, '')
      .replace(/[\\/:*?"<>|]/g, '_')
      .trim();
    return cleaned || fallback;
  }

  // 読み込んだファイル名から拡張子を除いた表示名を取り出す
  function extractFileBaseName(filename, fallback) {
    const base = String(filename || '')
      .trim()
      .replace(/\.(json|xml|tank)$/i, '')
      .trim();
    return base || fallback;
  }

  // タンク名（ファイル名）を更新し、ステータスバー・パネル・キャンバスに即時反映
  function setTankName(playerNum, newName) {
    const clean = String(newName || '').trim() || DEFAULT_TANK_NAMES[playerNum];
    tankNames[playerNum] = clean;

    try {
      const key = playerNum === 1 ? STORAGE_KEY_NAME_P1 : STORAGE_KEY_NAME_P2;
      localStorage.setItem(key, clean);
    } catch (e) {
      // ignore storage errors
    }

    if (tanks[playerNum - 1]) {
      tanks[playerNum - 1].name = getPlayerFullLabel(playerNum);
    }

    updateTankNameUI();
    drawScene();
  }

  function updateTankNameUI() {
    const p1Badge = document.getElementById('p1-name-badge');
    const p2Badge = document.getElementById('p2-name-badge');
    const p1Chip = document.getElementById('p1-file-badge');
    const p2Chip = document.getElementById('p2-file-badge');

    if (p1Badge) p1Badge.textContent = `🟦 ${getPlayerFullLabel(1)}`;
    if (p2Badge) p2Badge.textContent = `🟥 ${getPlayerFullLabel(2)}`;
    if (p1Chip) p1Chip.textContent = `🏷️ ${tankNames[1]}`;
    if (p2Chip) p2Chip.textContent = `🏷️ ${tankNames[2]}`;
  }

  function loadXmlToWorkspace(workspace, xmlText) {
    workspace.clear();
    if (!xmlText || !xmlText.trim()) return;
    const dom = Blockly.utils.xml.textToDom(xmlText);
    Blockly.Xml.domToWorkspace(dom, workspace);
  }

  function saveWorkspaceToStorage(playerNum) {
    const ws = playerNum === 1 ? workspaceP1 : workspaceP2;
    const key = playerNum === 1 ? STORAGE_KEY_P1 : STORAGE_KEY_P2;
    try {
      const dom = Blockly.Xml.workspaceToDom(ws);
      const xmlText = Blockly.Xml.domToText(dom);
      localStorage.setItem(key, xmlText);
      flashSaveBadge(`💾 プレイヤー${playerNum}を保存しました！`);
    } catch (e) {
      console.warn('Storage save skipped:', e);
    }
  }

  function flashSaveBadge(msg) {
    const badge = document.getElementById('save-indicator');
    badge.textContent = msg;
    setTimeout(() => {
      badge.textContent = '💾 自動保存オン';
    }, 2500);
  }

  // ワークスペースの現在のブロックをXML文字列として取得
  function getWorkspaceXmlText(workspace) {
    const dom = Blockly.Xml.workspaceToDom(workspace);
    return Blockly.Xml.domToText(dom);
  }

  // テキスト内容をローカルファイルとしてダウンロードさせるヘルパー
  function triggerFileDownload(filename, content, mimeType = 'application/json') {
    const blob = new Blob([content], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  // 名前を付けて保存ダイアログを開く
  function openSaveDialog(mode) {
    pendingSaveMode = mode;
    const dialog = document.getElementById('save-dialog');
    const titleEl = document.getElementById('save-dialog-title');
    const inputEl = document.getElementById('save-filename-input');
    const previewEl = document.getElementById('save-filename-preview');

    let defaultBase = 'tank-ai-battle-set';
    if (mode === 1) {
      titleEl.textContent = '🟦 プレイヤー1（青戦車）を名前を付けて保存';
      defaultBase = tankNames[1] !== DEFAULT_TANK_NAMES[1] ? tankNames[1] : 'tank-ai-player1';
    } else if (mode === 2) {
      titleEl.textContent = '🟥 プレイヤー2（赤戦車）を名前を付けて保存';
      defaultBase = tankNames[2] !== DEFAULT_TANK_NAMES[2] ? tankNames[2] : 'tank-ai-player2';
    } else {
      titleEl.textContent = '📦 両プレイヤーをまとめて名前を付けて保存';
    }

    if (dialog && typeof dialog.showModal === 'function') {
      inputEl.value = defaultBase;
      previewEl.textContent = `${sanitizeFilename(defaultBase, defaultBase)}.json`;
      dialog.showModal();
      inputEl.focus();
      inputEl.select();
    } else {
      // 古いブラウザ用フォールバック
      const entered = window.prompt('保存するファイルの名前を入力してください：', defaultBase);
      if (entered === null) return;
      executeSaveWithName(mode, entered);
    }
  }

  function executeSaveWithName(mode, rawName) {
    if (mode === 1 || mode === 2) {
      const fallback = `tank-ai-player${mode}`;
      const baseName = sanitizeFilename(rawName, fallback);
      exportPlayerToFile(mode, baseName);
    } else {
      const baseName = sanitizeFilename(rawName, 'tank-ai-battle-set');
      exportBothPlayersToFile(baseName);
    }
  }

  // 各プレイヤーのプログラムを名前を付けてファイルに保存（エクスポート）
  function exportPlayerToFile(playerNum, customBaseName) {
    const ws = playerNum === 1 ? workspaceP1 : workspaceP2;
    const xmlText = getWorkspaceXmlText(ws);
    const baseName = sanitizeFilename(customBaseName, `tank-ai-player${playerNum}`);
    const payload = {
      app: 'tank-battle-blockly',
      version: 1,
      type: 'single',
      player: playerNum,
      name: baseName,
      savedAt: new Date().toISOString(),
      xml: xmlText
    };
    const filename = `${baseName}.json`;
    triggerFileDownload(filename, JSON.stringify(payload, null, 2));
    saveWorkspaceToStorage(playerNum);
    setTankName(playerNum, baseName);
    flashSaveBadge(`📥 「${filename}」を保存しました！`);
  }

  // 両プレイヤーのプログラムを名前を付けて1つのファイルにまとめて保存
  function exportBothPlayersToFile(customBaseName) {
    const baseName = sanitizeFilename(customBaseName, 'tank-ai-battle-set');
    const payload = {
      app: 'tank-battle-blockly',
      version: 1,
      type: 'both',
      name: baseName,
      savedAt: new Date().toISOString(),
      p1Name: tankNames[1],
      p2Name: tankNames[2],
      p1Xml: getWorkspaceXmlText(workspaceP1),
      p2Xml: getWorkspaceXmlText(workspaceP2)
    };
    const filename = `${baseName}.json`;
    triggerFileDownload(filename, JSON.stringify(payload, null, 2));
    saveWorkspaceToStorage(1);
    saveWorkspaceToStorage(2);
    flashSaveBadge(`📦 「${filename}」を保存しました！`);
  }

  // ファイルからプログラムを読み込んでワークスペースに反映（JSON形式・生XML形式の両対応）
  function importFromFile(file, targetPlayer) {
    if (!file) return;
    const fileBaseName = extractFileBaseName(file.name, 'カスタムAI');
    const reader = new FileReader();
    reader.onload = (e) => {
      const content = String(e.target.result || '').trim();
      if (!content) return;

      try {
        // 1. JSON形式としてパースを試みる
        if (content.startsWith('{')) {
          const data = JSON.parse(content);
          if (targetPlayer === 'both') {
            if (data.p1Xml && data.p2Xml) {
              loadXmlToWorkspace(workspaceP1, data.p1Xml);
              loadXmlToWorkspace(workspaceP2, data.p2Xml);
              saveWorkspaceToStorage(1);
              saveWorkspaceToStorage(2);
              setTankName(1, data.p1Name || `${fileBaseName} (P1)`);
              setTankName(2, data.p2Name || `${fileBaseName} (P2)`);
              flashSaveBadge(`📂 「${fileBaseName}」を読み込みました！`);
              return;
            } else if (data.xml) {
              // 単体用ファイルが「両方読込」から選ばれた場合はプレイヤー1または記録されたプレイヤーに読み込む
              const pNum = data.player === 2 ? 2 : 1;
              const ws = pNum === 2 ? workspaceP2 : workspaceP1;
              loadXmlToWorkspace(ws, data.xml);
              saveWorkspaceToStorage(pNum);
              setTankName(pNum, fileBaseName);
              flashSaveBadge(`📂 プレイヤー${pNum}に「${fileBaseName}」を読み込みました！`);
              return;
            }
          } else {
            const ws = targetPlayer === 1 ? workspaceP1 : workspaceP2;
            const xmlToLoad = data.xml || (targetPlayer === 1 ? data.p1Xml : data.p2Xml) || data.p1Xml;
            if (xmlToLoad) {
              loadXmlToWorkspace(ws, xmlToLoad);
              saveWorkspaceToStorage(targetPlayer);
              setTankName(targetPlayer, fileBaseName);
              flashSaveBadge(`📂 プレイヤー${targetPlayer}に「${fileBaseName}」を読み込みました！`);
              return;
            }
          }
        }

        // 2. XML形式として直接読み込みを試みる
        if (content.startsWith('<')) {
          const pNum = targetPlayer === 2 ? 2 : 1;
          const ws = pNum === 2 ? workspaceP2 : workspaceP1;
          loadXmlToWorkspace(ws, content);
          saveWorkspaceToStorage(pNum);
          setTankName(pNum, fileBaseName);
          flashSaveBadge(`📂 プレイヤー${pNum}に「${fileBaseName}」を読み込みました！`);
          return;
        }

        alert('このファイルは戦車AIのプログラムファイルではありません。');
      } catch (err) {
        console.error('File import error:', err);
        alert('ファイルの読み込みに失敗しました。正しいプログラムファイル（.json または .xml）を選んでください。');
      }
    };
    reader.readAsText(file);
  }

  function initWorkspaces() {
    const toolbox = document.getElementById('toolbox');
    const commonOptions = {
      toolbox: toolbox,
      media: './vendor/blockly/media/',
      trashcan: true,
      scrollbars: true,
      zoom: {
        controls: true,
        wheel: false,
        startScale: 0.9,
        maxScale: 1.4,
        minScale: 0.5,
        scaleSpeed: 1.1
      },
      grid: {
        spacing: 20,
        length: 3,
        colour: '#e2e8f0',
        snap: true
      }
    };

    workspaceP1 = Blockly.inject('blockly-p1', commonOptions);
    workspaceP2 = Blockly.inject('blockly-p2', commonOptions);

    // 初期プログラムおよび名前の復元（ローカルストレージになければデフォルトサンプルをロード）
    let savedP1 = null;
    let savedP2 = null;
    let savedNameP1 = null;
    let savedNameP2 = null;
    try {
      savedP1 = localStorage.getItem(STORAGE_KEY_P1);
      savedP2 = localStorage.getItem(STORAGE_KEY_P2);
      savedNameP1 = localStorage.getItem(STORAGE_KEY_NAME_P1);
      savedNameP2 = localStorage.getItem(STORAGE_KEY_NAME_P2);
    } catch (e) {
      // ignore storage errors
    }

    tankNames[1] = savedNameP1 || DEFAULT_TANK_NAMES[1];
    tankNames[2] = savedNameP2 || DEFAULT_TANK_NAMES[2];
    updateTankNameUI();

    loadXmlToWorkspace(workspaceP1, savedP1 || PRESET_XML.scout);
    loadXmlToWorkspace(workspaceP2, savedP2 || PRESET_XML.turret);

    // 変更時に自動保存
    workspaceP1.addChangeListener((ev) => {
      if (ev.isUiEvent) return;
      saveWorkspaceToStorage(1);
    });
    workspaceP2.addChangeListener((ev) => {
      if (ev.isUiEvent) return;
      saveWorkspaceToStorage(2);
    });
  }

  // ---------------------------------------------------------------------------
  // イベントリスナー登録
  // ---------------------------------------------------------------------------
  function setupUIEvents() {
    // 対戦スタート / 再開
    document.getElementById('btn-start').addEventListener('click', () => {
      document.getElementById('result-overlay').classList.add('hidden');
      if (gameState === 'IDLE' || gameState === 'ENDED') {
        initBattleField(false);
        compileBothPlayers();
      } else if (gameState === 'PAUSED') {
        // 一時停止からの再開時も最新ブロックを反映可能にする
        compileBothPlayers();
      }
      gameState = 'RUNNING';
      updateButtonsUI();
    });

    // 一時停止
    document.getElementById('btn-pause').addEventListener('click', () => {
      if (gameState === 'RUNNING') {
        gameState = 'PAUSED';
        updateButtonsUI();
      }
    });

    // リセット
    document.getElementById('btn-reset').addEventListener('click', () => {
      document.getElementById('result-overlay').classList.add('hidden');
      gameState = 'IDLE';
      initBattleField(currentMapType === 'random');
      updateButtonsUI();
    });

    // 勝敗モーダル内のボタン
    document.getElementById('btn-rematch').addEventListener('click', () => {
      document.getElementById('result-overlay').classList.add('hidden');
      initBattleField(currentMapType === 'random');
      compileBothPlayers();
      gameState = 'RUNNING';
      updateButtonsUI();
    });

    document.getElementById('btn-close-result').addEventListener('click', () => {
      document.getElementById('result-overlay').classList.add('hidden');
      gameState = 'IDLE';
      initBattleField(false);
      updateButtonsUI();
    });

    // 速度変更 (1x / 2x)
    const btn1x = document.getElementById('btn-speed-1x');
    const btn2x = document.getElementById('btn-speed-2x');
    btn1x.addEventListener('click', () => {
      gameSpeed = 1;
      btn1x.classList.add('active');
      btn2x.classList.remove('active');
    });
    btn2x.addEventListener('click', () => {
      gameSpeed = 2;
      btn2x.classList.add('active');
      btn1x.classList.remove('active');
    });

    // マップ変更
    document.getElementById('select-map').addEventListener('change', (e) => {
      currentMapType = e.target.value;
      document.getElementById('result-overlay').classList.add('hidden');
      gameState = 'IDLE';
      initBattleField(true);
      updateButtonsUI();
    });

    // 視界表示切替
    document.getElementById('chk-show-sight').addEventListener('change', (e) => {
      showSight = e.target.checked;
      drawScene();
    });

    // サンプルAIプリセット選択
    document.getElementById('preset-p1').addEventListener('change', (e) => {
      const val = e.target.value;
      if (!val) return;
      if (val === 'clear') {
        workspaceP1.clear();
        setTankName(1, DEFAULT_TANK_NAMES[1]);
      } else if (PRESET_XML[val]) {
        loadXmlToWorkspace(workspaceP1, PRESET_XML[val]);
        setTankName(1, PRESET_NAMES[val] || DEFAULT_TANK_NAMES[1]);
      }
      saveWorkspaceToStorage(1);
    });

    document.getElementById('preset-p2').addEventListener('change', (e) => {
      const val = e.target.value;
      if (!val) return;
      if (val === 'clear') {
        workspaceP2.clear();
        setTankName(2, DEFAULT_TANK_NAMES[2]);
      } else if (PRESET_XML[val]) {
        loadXmlToWorkspace(workspaceP2, PRESET_XML[val]);
        setTankName(2, PRESET_NAMES[val] || DEFAULT_TANK_NAMES[2]);
      }
      saveWorkspaceToStorage(2);
    });

    // ファイル保存（名前を付けてエクスポート）＆ファイル読込（インポート）ボタン
    document.getElementById('btn-save-p1').addEventListener('click', () => openSaveDialog(1));
    document.getElementById('btn-save-p2').addEventListener('click', () => openSaveDialog(2));
    document.getElementById('btn-export-both').addEventListener('click', () => openSaveDialog('both'));

    // 名前を付けて保存ダイアログのイベント
    const saveDialog = document.getElementById('save-dialog');
    const saveForm = document.getElementById('save-form');
    const saveInput = document.getElementById('save-filename-input');
    const savePreview = document.getElementById('save-filename-preview');

    saveInput.addEventListener('input', () => {
      const fallback = pendingSaveMode === 1
        ? 'tank-ai-player1'
        : pendingSaveMode === 2
          ? 'tank-ai-player2'
          : 'tank-ai-battle-set';
      savePreview.textContent = `${sanitizeFilename(saveInput.value, fallback)}.json`;
    });

    saveForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (pendingSaveMode !== null) {
        executeSaveWithName(pendingSaveMode, saveInput.value);
      }
      saveDialog.close();
    });

    document.getElementById('btn-close-save').addEventListener('click', () => saveDialog.close());
    document.getElementById('btn-cancel-save').addEventListener('click', () => saveDialog.close());
    saveDialog.addEventListener('click', (e) => {
      if (e.target === saveDialog) saveDialog.close();
    });

    const fileInputP1 = document.getElementById('file-input-p1');
    const fileInputP2 = document.getElementById('file-input-p2');
    const fileInputBoth = document.getElementById('file-input-both');

    document.getElementById('btn-load-p1').addEventListener('click', () => {
      fileInputP1.value = '';
      fileInputP1.click();
    });
    document.getElementById('btn-load-p2').addEventListener('click', () => {
      fileInputP2.value = '';
      fileInputP2.click();
    });
    document.getElementById('btn-import-both').addEventListener('click', () => {
      fileInputBoth.value = '';
      fileInputBoth.click();
    });

    fileInputP1.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importFromFile(e.target.files[0], 1);
      }
    });
    fileInputP2.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importFromFile(e.target.files[0], 2);
      }
    });
    fileInputBoth.addEventListener('change', (e) => {
      if (e.target.files && e.target.files[0]) {
        importFromFile(e.target.files[0], 'both');
      }
    });

    // レイアウト切替（左右2分割 ⇔ タブ単体表示）
    const wrapper = document.getElementById('workspaces-wrapper');
    const tabP1 = document.getElementById('tab-p1');
    const tabP2 = document.getElementById('tab-p2');
    const panelP1 = document.getElementById('panel-p1');
    const panelP2 = document.getElementById('panel-p2');

    function activateTab(playerNum) {
      if (playerNum === 1) {
        tabP1.className = 'tab-btn active-blue';
        tabP2.className = 'tab-btn';
        panelP1.classList.add('active');
        panelP2.classList.remove('active');
      } else {
        tabP1.className = 'tab-btn';
        tabP2.className = 'tab-btn active-red';
        panelP2.classList.add('active');
        panelP1.classList.remove('active');
      }
      setTimeout(() => {
        Blockly.svgResize(workspaceP1);
        Blockly.svgResize(workspaceP2);
      }, 50);
    }

    tabP1.addEventListener('click', () => {
      wrapper.classList.remove('split-mode');
      wrapper.classList.add('tab-mode');
      activateTab(1);
    });

    tabP2.addEventListener('click', () => {
      wrapper.classList.remove('split-mode');
      wrapper.classList.add('tab-mode');
      activateTab(2);
    });

    document.getElementById('btn-layout-toggle').addEventListener('click', () => {
      if (wrapper.classList.contains('split-mode')) {
        wrapper.classList.remove('split-mode');
        wrapper.classList.add('tab-mode');
        activateTab(1);
      } else {
        wrapper.classList.remove('tab-mode');
        wrapper.classList.add('split-mode');
        panelP1.classList.add('active');
        panelP2.classList.add('active');
        tabP1.className = 'tab-btn active-blue';
        tabP2.className = 'tab-btn active-red';
        setTimeout(() => {
          Blockly.svgResize(workspaceP1);
          Blockly.svgResize(workspaceP2);
        }, 50);
      }
    });

    // ヘルプダイアログ
    const helpDialog = document.getElementById('help-dialog');
    document.getElementById('btn-help').addEventListener('click', () => {
      if (typeof helpDialog.showModal === 'function') {
        helpDialog.showModal();
      }
    });
    document.getElementById('btn-close-help').addEventListener('click', () => helpDialog.close());
    document.getElementById('btn-ok-help').addEventListener('click', () => helpDialog.close());
    helpDialog.addEventListener('click', (e) => {
      if (e.target === helpDialog) helpDialog.close();
    });

    // ウィンドウリサイズ時のBlocklyリサイズ
    window.addEventListener('resize', () => {
      Blockly.svgResize(workspaceP1);
      Blockly.svgResize(workspaceP2);
    });
  }

  // ---------------------------------------------------------------------------
  // エントリーポイント
  // ---------------------------------------------------------------------------
  window.addEventListener('DOMContentLoaded', () => {
    initWorkspaces();
    setupUIEvents();
    initBattleField(true);
    requestAnimationFrame(gameLoop);
  });
})();
