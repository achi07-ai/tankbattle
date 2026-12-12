/**
 * blocks.js
 * 小学生向けカスタムBlocklyブロック定義およびJavaScriptコードジェネレーター
 *
 * 【安全設計】
 * - すべてのイベントブロック（ずっと繰り返す / 敵を見つけたとき / 壁にぶつかったとき）の本体は
 *   1フレーム（または1思考ティック）につき上から順に評価され、アクション命令をキューに登録します。
 * - 無限ループによるブラウザフリーズを完全に防ぐため、ループ自体をゲームエンジンのティック周期で駆動し、
 *   さらに1ティックあたりの最大ステップ数ガード（__checkStep()）を組み込んでいます。
 */

(function () {
  // Blockly v10 対応: javascriptGenerator の取得
  const jsGen = (Blockly.JavaScript || (window.javascript && window.javascript.javascriptGenerator));

  // ---------------------------------------------------------------------------
  // ① イベント / ループ ブロック
  // ---------------------------------------------------------------------------

  // ずっと繰り返す（メインループ）
  Blockly.Blocks['tank_forever'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('🔄 ずっと繰り返す（メインループ）');
      this.appendStatementInput('DO')
        .setCheck(null)
        .appendField('やること');
      this.setColour('#E67E22');
      this.setTooltip('バトル中、ずっとくり返し実行される基本のプログラムです。');
      this.setHelpUrl('');
    }
  };

  // 敵を見つけたとき
  Blockly.Blocks['tank_on_enemy_spotted'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('👀 敵を見つけたとき');
      this.appendStatementInput('DO')
        .setCheck(null)
        .appendField('やること');
      this.setColour('#E67E22');
      this.setTooltip('正面の視界（障害物の裏ではない場所）に敵戦車が見えているときに優先して実行されます。');
      this.setHelpUrl('');
    }
  };

  // 壁にぶつかったとき
  Blockly.Blocks['tank_on_wall_hit'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('💥 壁にぶつかったとき');
      this.appendStatementInput('DO')
        .setCheck(null)
        .appendField('やること');
      this.setColour('#E67E22');
      this.setTooltip('外周の壁やブロックにぶつかったときに優先して実行されます。');
      this.setHelpUrl('');
    }
  };

  // 相手が弾を撃ったとき
  Blockly.Blocks['tank_on_enemy_fired'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('🚨 相手が弾を撃ったとき');
      this.appendStatementInput('DO')
        .setCheck(null)
        .appendField('やること');
      this.setColour('#E67E22');
      this.setTooltip('相手戦車が弾を発射した瞬間に優先して実行されます（弾をよける動きなどに使えます）。');
      this.setHelpUrl('');
    }
  };

  // ---------------------------------------------------------------------------
  // ② アクション（動作）ブロック
  // ---------------------------------------------------------------------------

  // 前へ進む
  Blockly.Blocks['tank_move_forward'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('⬆️ 前へ進む');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour('#3498DB');
      this.setTooltip('戦車が向いている方向へ進みます。');
    }
  };

  // 後ろへ下がる
  Blockly.Blocks['tank_move_backward'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('⬇️ 後ろへ下がる');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour('#3498DB');
      this.setTooltip('戦車が後ろへバックします。');
    }
  };

  // 右へ [30 / 45 / 90] 度回転する
  Blockly.Blocks['tank_turn_right'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('↪️ 右へ')
        .appendField(new Blockly.FieldDropdown([
          ['30', '30'],
          ['45', '45'],
          ['90', '90']
        ]), 'ANGLE')
        .appendField('度回転する');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour('#3498DB');
      this.setTooltip('時計回りに指定した角度だけ向きを変えます。');
    }
  };

  // 左へ [30 / 45 / 90] 度回転する
  Blockly.Blocks['tank_turn_left'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('↩️ 左へ')
        .appendField(new Blockly.FieldDropdown([
          ['30', '30'],
          ['45', '45'],
          ['90', '90']
        ]), 'ANGLE')
        .appendField('度回転する');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour('#3498DB');
      this.setTooltip('反時計回りに指定した角度だけ向きを変えます。');
    }
  };

  // 弾を発射する
  Blockly.Blocks['tank_fire'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('🔥 弾を発射する');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour('#3498DB');
      this.setTooltip('正面に向かって弾を撃ちます（クールダウン1秒、画面に最大2発まで）。');
    }
  };

  // ---------------------------------------------------------------------------
  // ③ センサー / 条件判定（値・真偽値ブロック）
  // ---------------------------------------------------------------------------

  // 正面に敵が見えているか？
  Blockly.Blocks['tank_can_see_enemy'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('👁️ 正面に敵が見えているか？');
      this.setOutput(true, 'Boolean');
      this.setColour('#2ECC71');
      this.setTooltip('前方60度の視界内に敵がいて、壁に遮られていないときに「正しい（true）」になります。');
    }
  };

  // 正面に壁があるか？
  Blockly.Blocks['tank_is_wall_ahead'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('🧱 正面に壁があるか？');
      this.setOutput(true, 'Boolean');
      this.setColour('#2ECC71');
      this.setTooltip('すぐ前に壁や障害物があるときに「正しい（true）」になります。');
    }
  };

  // 敵のいる方向（角度）
  Blockly.Blocks['tank_enemy_angle'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('🧭 敵のいる方向（角度）');
      this.setOutput(true, 'Number');
      this.setColour('#2ECC71');
      this.setTooltip('自分の正面を0度として、敵が右側にいればプラス（0〜180）、左側にいればマイナス（-180〜0）の角度を返します。');
    }
  };

  // 敵とのきょり
  Blockly.Blocks['tank_enemy_distance'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('📏 敵とのきょり');
      this.setOutput(true, 'Number');
      this.setColour('#2ECC71');
      this.setTooltip('自分の戦車から相手の戦車までの距離（ピクセル単位、約40〜700）を返します。');
    }
  };

  // 弾が発射できる状態か？
  Blockly.Blocks['tank_can_fire'] = {
    init: function () {
      this.appendDummyInput()
        .appendField('🟢 弾が発射できる状態か？');
      this.setOutput(true, 'Boolean');
      this.setColour('#2ECC71');
      this.setTooltip('クールダウン（1秒）が終わっていて、画面内の自分の弾が2発未満のときに「正しい（true）」になります。');
    }
  };

  // ---------------------------------------------------------------------------
  // ④ 制御・ロジック ブロック
  // ---------------------------------------------------------------------------

  // もし [条件] なら
  Blockly.Blocks['tank_if'] = {
    init: function () {
      this.appendValueInput('COND')
        .setCheck('Boolean')
        .appendField('もし');
      this.appendStatementInput('DO')
        .setCheck(null)
        .appendField('なら');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour('#9B59B6');
      this.setTooltip('条件が正しいときだけ、中のブロックを実行します。');
    }
  };

  // もし [条件] なら 〜 そうでなければ 〜
  Blockly.Blocks['tank_if_else'] = {
    init: function () {
      this.appendValueInput('COND')
        .setCheck('Boolean')
        .appendField('もし');
      this.appendStatementInput('DO')
        .setCheck(null)
        .appendField('なら');
      this.appendStatementInput('ELSE')
        .setCheck(null)
        .appendField('そうでなければ');
      this.setPreviousStatement(true, null);
      this.setNextStatement(true, null);
      this.setColour('#9B59B6');
      this.setTooltip('条件が正しいときと、そうでないときで動きを切り替えます。');
    }
  };

  // [数・角度] の比較（<, =, >）
  Blockly.Blocks['tank_compare'] = {
    init: function () {
      this.appendValueInput('A')
        .setCheck('Number');
      this.appendDummyInput()
        .appendField(new Blockly.FieldDropdown([
          ['＜（より小さい）', 'LT'],
          ['＝（同じ）', 'EQ'],
          ['＞（より大きい）', 'GT'],
          ['≦（以下）', 'LTE'],
          ['≧（以上）', 'GTE']
        ]), 'OP');
      this.appendValueInput('B')
        .setCheck('Number');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setColour('#9B59B6');
      this.setTooltip('2つの数や角度をくらべます。');
    }
  };

  // かつ / または
  Blockly.Blocks['tank_logic_op'] = {
    init: function () {
      this.appendValueInput('A')
        .setCheck('Boolean');
      this.appendDummyInput()
        .appendField(new Blockly.FieldDropdown([
          ['かつ（両方正しい）', 'AND'],
          ['または（どちらか正しい）', 'OR']
        ]), 'OP');
      this.appendValueInput('B')
        .setCheck('Boolean');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setColour('#9B59B6');
      this.setTooltip('2つの条件を組み合わせます。');
    }
  };

  // 〜ではない
  Blockly.Blocks['tank_logic_not'] = {
    init: function () {
      this.appendValueInput('BOOL')
        .setCheck('Boolean')
        .appendField('❗');
      this.appendDummyInput()
        .appendField('ではない');
      this.setInputsInline(true);
      this.setOutput(true, 'Boolean');
      this.setColour('#9B59B6');
      this.setTooltip('条件の「正しい」「まちがい」を反対にします。');
    }
  };

  // 数値ブロック
  Blockly.Blocks['tank_number'] = {
    init: function () {
      this.appendDummyInput()
        .appendField(new Blockly.FieldNumber(0, -360, 1000, 1), 'NUM');
      this.setOutput(true, 'Number');
      this.setColour('#9B59B6');
      this.setTooltip('距離や角度などの数字を指定します。');
    }
  };

  // ---------------------------------------------------------------------------
  // JavaScript コードジェネレーター定義
  // ---------------------------------------------------------------------------

  const ORDER_ATOMIC = jsGen.ORDER_ATOMIC || 0;
  const ORDER_RELATIONAL = jsGen.ORDER_RELATIONAL || 8;
  const ORDER_LOGICAL_AND = jsGen.ORDER_LOGICAL_AND || 13;
  const ORDER_LOGICAL_NOT = jsGen.ORDER_LOGICAL_NOT || 4;

  // イベントハンドラ登録コードに変換
  jsGen.forBlock['tank_forever'] = function (block, generator) {
    const branch = generator.statementToCode(block, 'DO');
    return `api.onForever(function() {\n  api.checkStep();\n${branch}});\n`;
  };

  jsGen.forBlock['tank_on_enemy_spotted'] = function (block, generator) {
    const branch = generator.statementToCode(block, 'DO');
    return `api.onEnemySpotted(function() {\n  api.checkStep();\n${branch}});\n`;
  };

  jsGen.forBlock['tank_on_wall_hit'] = function (block, generator) {
    const branch = generator.statementToCode(block, 'DO');
    return `api.onWallHit(function() {\n  api.checkStep();\n${branch}});\n`;
  };

  jsGen.forBlock['tank_on_enemy_fired'] = function (block, generator) {
    const branch = generator.statementToCode(block, 'DO');
    return `api.onEnemyFired(function() {\n  api.checkStep();\n${branch}});\n`;
  };

  // アクション
  jsGen.forBlock['tank_move_forward'] = function () {
    return 'api.moveForward();\n';
  };

  jsGen.forBlock['tank_move_backward'] = function () {
    return 'api.moveBackward();\n';
  };

  jsGen.forBlock['tank_turn_right'] = function (block) {
    const angle = Number(block.getFieldValue('ANGLE')) || 45;
    return `api.turnRight(${angle});\n`;
  };

  jsGen.forBlock['tank_turn_left'] = function (block) {
    const angle = Number(block.getFieldValue('ANGLE')) || 45;
    return `api.turnLeft(${angle});\n`;
  };

  jsGen.forBlock['tank_fire'] = function () {
    return 'api.fire();\n';
  };

  // センサー
  jsGen.forBlock['tank_can_see_enemy'] = function () {
    return ['api.canSeeEnemy()', ORDER_ATOMIC];
  };

  jsGen.forBlock['tank_is_wall_ahead'] = function () {
    return ['api.isWallAhead()', ORDER_ATOMIC];
  };

  jsGen.forBlock['tank_enemy_angle'] = function () {
    return ['api.getEnemyAngle()', ORDER_ATOMIC];
  };

  jsGen.forBlock['tank_enemy_distance'] = function () {
    return ['api.getEnemyDistance()', ORDER_ATOMIC];
  };

  jsGen.forBlock['tank_can_fire'] = function () {
    return ['api.canFire()', ORDER_ATOMIC];
  };

  // 制御・ロジック
  jsGen.forBlock['tank_if'] = function (block, generator) {
    const cond = generator.valueToCode(block, 'COND', ORDER_ATOMIC) || 'false';
    const branch = generator.statementToCode(block, 'DO');
    return `api.checkStep();\nif (${cond}) {\n${branch}}\n`;
  };

  jsGen.forBlock['tank_if_else'] = function (block, generator) {
    const cond = generator.valueToCode(block, 'COND', ORDER_ATOMIC) || 'false';
    const branchDo = generator.statementToCode(block, 'DO');
    const branchElse = generator.statementToCode(block, 'ELSE');
    return `api.checkStep();\nif (${cond}) {\n${branchDo}} else {\n${branchElse}}\n`;
  };

  jsGen.forBlock['tank_compare'] = function (block, generator) {
    const opMap = {
      LT: '<',
      EQ: '===',
      GT: '>',
      LTE: '<=',
      GTE: '>='
    };
    const op = opMap[block.getFieldValue('OP')] || '===';
    const a = generator.valueToCode(block, 'A', ORDER_RELATIONAL) || '0';
    const b = generator.valueToCode(block, 'B', ORDER_RELATIONAL) || '0';
    return [`(${a} ${op} ${b})`, ORDER_RELATIONAL];
  };

  jsGen.forBlock['tank_logic_op'] = function (block, generator) {
    const op = block.getFieldValue('OP') === 'AND' ? '&&' : '||';
    const a = generator.valueToCode(block, 'A', ORDER_LOGICAL_AND) || 'false';
    const b = generator.valueToCode(block, 'B', ORDER_LOGICAL_AND) || 'false';
    return [`(${a} ${op} ${b})`, ORDER_LOGICAL_AND];
  };

  jsGen.forBlock['tank_logic_not'] = function (block, generator) {
    const val = generator.valueToCode(block, 'BOOL', ORDER_LOGICAL_NOT) || 'false';
    return [`(!${val})`, ORDER_LOGICAL_NOT];
  };

  jsGen.forBlock['tank_number'] = function (block) {
    const num = Number(block.getFieldValue('NUM')) || 0;
    return [String(num), ORDER_ATOMIC];
  };
})();
