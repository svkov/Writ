import { buildReplayMarks, buildReplayState } from '../core/replayPlayer';
import { ReplayEvent, replayRecorder } from '../core/replayRecorder';
import { getSkillDisplayName, normalizeCharacterScript } from '../core/scriptEngine';
import { getCharacterDisplayName, text } from '../content/texts';
import { renderFlowDiagram } from './flowRenderer';
import { is3D } from '../editionMode';

function formatTime(ms: number): string {
  const totalSec = Math.max(0, Math.floor(ms / 1000));
  const minutes = Math.floor(totalSec / 60);
  const seconds = totalSec % 60;
  return `${minutes}:${String(seconds).padStart(2, '0')}`;
}

function eventLabel(event: ReplayEvent, names: Map<string, string>): string {
  const actorName = (entityId: string) => names.get(entityId) ?? text('battle.log.fallback.actor');
  const targetName = (entityId: string) => names.get(entityId) ?? text('battle.log.fallback.target');

  switch (event.type) {
    case 'attack':
      return `${actorName(event.from)} → ${targetName(event.to)}: ${event.dmg}`;
    case 'skill':
      return `${actorName(event.who)}: ${getSkillDisplayName(event.skill)}${event.target ? ` → ${targetName(event.target)}` : ''}`;
    case 'death':
      return `${actorName(event.who)} погиб`;
    case 'rule_fired':
      return `${getCharacterDisplayName(event.charId)}: ${event.ruleLabel}`;
    case 'hp_change': {
      const verb = event.change === 'heal' ? '+' : '-';
      return `${actorName(event.who)}: ${verb}${event.delta} → ${event.hp}/${event.maxHp}`;
    }
    case 'wave_start':
      return `${text('replay.wave.label')} ${event.wave}`;
  }
}

function markColor(kind: 'death' | 'skill' | 'rule' | 'wave'): string {
  switch (kind) {
    case 'death': return '#ff7b7b';
    case 'skill': return '#7bbcff';
    case 'rule': return '#f2c66f';
    case 'wave': return '#7de0a2';
  }
}

export async function showReplayScreen(replayInput = replayRecorder.getLastBattle()): Promise<void> {
  if (!replayInput || typeof document === 'undefined') return;
  const replay = replayInput;
  const views = is3D ? await import('../edition/portraits') : null;

  const names = new Map(replay.participants.map(participant => [participant.entityId, participant.name]));
  const marks = buildReplayMarks(replay);
  const availableChars = replay.partyOrder.filter((charId) => {
    const script = replay.scriptsByCharId[charId];
    if (!script) return false;
    const normalized = normalizeCharacterScript(script);
    return normalized.rules.length > 0 || ('targetPriorities' in normalized && normalized.targetPriorities.length > 0);
  });
  let selectedCharId = availableChars[0] ?? null;
  let currentTime = 0;
  let playing = false;
  let speed = 1;
  let rafId = 0;
  let lastFrame = performance.now();

  await new Promise<void>((resolve) => {
    const overlay = document.createElement('div');
    overlay.classList.add('writ-replay');
    overlay.style.cssText = [
      'position:fixed',
      'inset:0',
      'z-index:720',
      'background:rgba(7,10,16,0.9)',
      'display:flex',
      'align-items:center',
      'justify-content:center',
      'padding:16px',
      'box-sizing:border-box',
      'font-family:system-ui,-apple-system,sans-serif',
    ].join(';');

    const panel = document.createElement('div');
    panel.style.cssText = [
      'width:min(1180px, 100%)',
      'height:min(780px, calc(100vh - 32px))',
      'display:grid',
      'grid-template-columns:minmax(0, 1.4fr) minmax(320px, 0.9fr)',
      'gap:16px',
      'padding:18px',
      'border-radius:18px',
      'background:linear-gradient(180deg, #131b2b 0%, #0a0f18 100%)',
      'border:1px solid rgba(123,188,255,0.2)',
      'color:#eef5ff',
      'box-shadow:0 24px 64px rgba(0,0,0,0.45)',
      'box-sizing:border-box',
    ].join(';');

    const left = document.createElement('div');
    left.style.cssText = 'display:flex;flex-direction:column;min-width:0;';
    const right = document.createElement('div');
    right.style.cssText = 'display:flex;flex-direction:column;min-width:0;overflow:hidden;';

    const header = document.createElement('div');
    header.style.cssText = 'display:flex;justify-content:space-between;gap:16px;align-items:flex-start;margin-bottom:14px;';
    const titleWrap = document.createElement('div');
    titleWrap.innerHTML = `
      <div style="font-size:24px;font-weight:800;color:#7bbcff;">ПОВТОР БОЯ</div>
      <div style="margin-top:6px;font-size:14px;color:#b8c7da;">${replay.battleLabel} · ${replay.resultLabel}</div>
    `;
    const closeBtn = document.createElement('button');
    closeBtn.textContent = 'Закрыть';
    closeBtn.style.cssText = 'padding:10px 14px;border:none;border-radius:10px;background:#1a2436;color:#fff;font-weight:600;cursor:pointer;';
    header.appendChild(titleWrap);
    header.appendChild(closeBtn);
    left.appendChild(header);
    const stage = views?.replayStage(left, replay);

    const timelineBox = document.createElement('div');
    timelineBox.style.cssText = 'padding:16px;border-radius:14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);';
    const timeRow = document.createElement('div');
    timeRow.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:12px;margin-bottom:10px;';
    const timeLabel = document.createElement('div');
    timeLabel.style.cssText = 'font-size:14px;font-weight:700;';
    const speedGroup = document.createElement('div');
    speedGroup.style.cssText = 'display:flex;gap:6px;';
    [1, 2, 4].forEach(value => {
      const btn = document.createElement('button');
      btn.textContent = `${value}x`;
      btn.dataset.speed = String(value);
      btn.style.cssText = 'padding:6px 10px;border-radius:999px;border:1px solid rgba(123,188,255,0.22);background:#0f1624;color:#b9c8dc;cursor:pointer;';
      btn.addEventListener('click', () => {
        speed = value;
        syncSpeedButtons();
      });
      speedGroup.appendChild(btn);
    });
    timeRow.appendChild(timeLabel);
    timeRow.appendChild(speedGroup);
    timelineBox.appendChild(timeRow);

    const markerTrack = document.createElement('div');
    markerTrack.style.cssText = 'position:relative;height:24px;margin-bottom:6px;';
    timelineBox.appendChild(markerTrack);

    const slider = document.createElement('input');
    slider.type = 'range';
    slider.min = '0';
    slider.max = String(Math.max(1, Math.floor(replay.durationMs)));
    slider.value = '0';
    slider.style.cssText = 'width:100%;margin:0;';
    slider.addEventListener('input', () => {
      currentTime = Number(slider.value);
      render();
    });
    timelineBox.appendChild(slider);

    const controls = document.createElement('div');
    controls.style.cssText = 'display:flex;gap:8px;align-items:center;justify-content:flex-start;margin-top:12px;flex-wrap:wrap;';
    const back5Btn = document.createElement('button');
    back5Btn.textContent = '◀◀ 5с';
    const back1Btn = document.createElement('button');
    back1Btn.textContent = '◀ 1с';
    const playBtn = document.createElement('button');
    playBtn.textContent = '▶';
    playBtn.style.background = '#2f8cff';
    playBtn.style.color = '#fff';
    const forward1Btn = document.createElement('button');
    forward1Btn.textContent = '1с ▶';
    const forward5Btn = document.createElement('button');
    forward5Btn.textContent = '5с ▶▶';
    [back5Btn, back1Btn, playBtn, forward1Btn, forward5Btn].forEach(button => {
      button.style.cssText += ';padding:9px 12px;border:none;border-radius:10px;background:#1a2436;color:#eef5ff;font-weight:600;cursor:pointer;';
    });
    controls.append(back5Btn, back1Btn, playBtn, forward1Btn, forward5Btn);
    timelineBox.appendChild(controls);
    left.appendChild(timelineBox);

    const stateGrid = document.createElement('div');
    stateGrid.style.cssText = 'display:grid;grid-template-columns:1fr 1fr;gap:12px;margin-top:16px;min-height:0;flex:1;';
    const partyBox = document.createElement('div');
    const enemyBox = document.createElement('div');
    [partyBox, enemyBox].forEach(box => {
      box.style.cssText = 'padding:16px;border-radius:14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);overflow:auto;min-height:0;';
    });
    stateGrid.append(partyBox, enemyBox);
    left.appendChild(stateGrid);

    const scriptBox = document.createElement('div');
    scriptBox.style.cssText = 'padding:16px;border-radius:14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);overflow:hidden;display:flex;flex-direction:column;min-height:0;';
    const scriptHeader = document.createElement('div');
    scriptHeader.style.cssText = 'display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px;';
    const scriptTitle = document.createElement('div');
    scriptTitle.textContent = 'Скрипт';
    scriptTitle.style.cssText = 'font-size:15px;font-weight:700;color:#7bbcff;';
    const scriptTabs = document.createElement('div');
    scriptTabs.style.cssText = 'display:flex;gap:6px;flex-wrap:wrap;';
    scriptHeader.append(scriptTitle, scriptTabs);
    const scriptFlow = document.createElement('div');
    scriptFlow.style.cssText = 'overflow:auto;min-height:0;flex:1;padding-right:4px;';
    scriptBox.append(scriptHeader, scriptFlow);
    right.appendChild(scriptBox);

    const eventBox = document.createElement('div');
    eventBox.style.cssText = 'margin-top:16px;padding:16px;border-radius:14px;background:rgba(255,255,255,0.04);border:1px solid rgba(255,255,255,0.06);display:flex;flex-direction:column;min-height:0;overflow:hidden;';
    const eventTitle = document.createElement('div');
    eventTitle.textContent = 'События';
    eventTitle.style.cssText = 'font-size:15px;font-weight:700;color:#7bbcff;margin-bottom:10px;';
    const latestEventEl = document.createElement('div');
    latestEventEl.style.cssText = 'padding:10px 12px;border-radius:10px;background:rgba(123,188,255,0.08);color:#dce9fa;font-size:13px;line-height:1.5;';
    const eventList = document.createElement('div');
    eventList.style.cssText = 'margin-top:10px;display:flex;flex-direction:column;gap:6px;overflow:auto;min-height:0;';
    eventBox.append(eventTitle, latestEventEl, eventList);
    right.appendChild(eventBox);

    panel.append(left, right);
    overlay.appendChild(panel);
    document.body.appendChild(overlay);

    const eventRows = replay.events.map(event => {
      const row = document.createElement('button');
      row.type = 'button';
      row.textContent = `${formatTime(event.t)} · ${eventLabel(event, names)}`;
      row.style.cssText = 'text-align:left;padding:9px 10px;border-radius:10px;border:1px solid rgba(255,255,255,0.06);background:#0f1624;color:#c8d5e6;cursor:pointer;';
      row.addEventListener('click', () => {
        currentTime = event.t;
        render();
      });
      eventList.appendChild(row);
      return { event, row };
    });

    function renderScriptTabs() {
      scriptTabs.innerHTML = '';
      if (availableChars.length === 0) {
        scriptFlow.innerHTML = '<div style="color:#8ea1b8;font-size:13px;">В этом бою нет сохранённых скриптов персонажей.</div>';
        return;
      }
      availableChars.forEach(charId => {
        const btn = document.createElement('button');
        btn.textContent = getCharacterDisplayName(charId);
        btn.style.cssText = `padding:6px 10px;border-radius:999px;border:1px solid rgba(123,188,255,0.2);cursor:pointer;${selectedCharId === charId ? 'background:#2f8cff;color:#fff;' : 'background:#0f1624;color:#c6d4e4;'}`;
        btn.addEventListener('click', () => {
          selectedCharId = charId;
          renderScript();
          render();
        });
        scriptTabs.appendChild(btn);
      });
      renderScript();
    }

    function renderScript() {
      if (!selectedCharId) {
        scriptFlow.innerHTML = '<div style="color:#8ea1b8;font-size:13px;">Скрипт недоступен.</div>';
        return;
      }
      renderFlowDiagram(replay.scriptsByCharId[selectedCharId] ?? normalizeCharacterScript([]), scriptFlow, selectedCharId);
    }

    function syncSpeedButtons() {
      speedGroup.querySelectorAll<HTMLButtonElement>('button').forEach(button => {
        const active = Number(button.dataset.speed) === speed;
        button.style.background = active ? '#2f8cff' : '#0f1624';
        button.style.color = active ? '#fff' : '#b9c8dc';
      });
    }

    function setPlaying(nextPlaying: boolean) {
      playing = nextPlaying;
      playBtn.textContent = playing ? '⏸' : '▶';
      if (playing) {
        lastFrame = performance.now();
        step();
      } else if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
    }

    function step() {
      if (!playing) return;
      const now = performance.now();
      const delta = (now - lastFrame) * speed;
      lastFrame = now;
      currentTime = Math.min(replay.durationMs, currentTime + delta);
      render();
      if (currentTime >= replay.durationMs) {
        setPlaying(false);
        return;
      }
      rafId = requestAnimationFrame(step);
    }

    function renderParticipants(replayState: ReturnType<typeof buildReplayState>) {
      const groups = {
        player: replayState.participants.filter(participant => participant.side === 'player' && participant.spawned),
        enemy: replayState.participants.filter(participant => participant.side === 'enemy' && participant.spawned),
      };

      const renderGroup = (container: HTMLElement, title: string, participants: typeof groups.player) => {
        container.innerHTML = `<div style="font-size:15px;font-weight:700;color:#7bbcff;margin-bottom:10px;">${title}</div>`;
        participants.forEach(participant => {
          const row = document.createElement('div');
          row.style.cssText = `padding:10px 12px;border-radius:10px;background:rgba(255,255,255,0.04);margin-bottom:8px;opacity:${participant.alive ? '1' : '0.55'};`;
          const pct = participant.maxHp > 0 ? Math.max(0, (participant.currentHp / participant.maxHp) * 100) : 0;
          row.innerHTML = `
            <div style="display:flex;justify-content:space-between;gap:8px;font-size:13px;">
              <strong>${participant.name}</strong>
              <span>${participant.currentHp}/${participant.maxHp}</span>
            </div>
            <div style="margin-top:8px;height:8px;border-radius:999px;background:#162033;overflow:hidden;">
              <div style="height:100%;width:${pct}%;background:${participant.alive ? '#2f8cff' : '#7b889a'};"></div>
            </div>
          `;
          container.appendChild(row);
        });
      };

      renderGroup(partyBox, 'Отряд', groups.player);
      renderGroup(enemyBox, 'Враги', groups.enemy);
    }

    function render() {
      const replayState = buildReplayState(replay, currentTime);
      stage?.draw(replayState);
      slider.value = String(Math.floor(currentTime));
      timeLabel.textContent = `${formatTime(currentTime)} / ${formatTime(replay.durationMs)} · Волна ${replayState.activeWave}`;
      latestEventEl.textContent = replayState.latestEvent ? eventLabel(replayState.latestEvent, names) : 'Бой ещё не начался.';
      renderParticipants(replayState);

      eventRows.forEach(({ event, row }) => {
        const active = event.t <= currentTime && currentTime - event.t < 1500;
        row.style.background = active ? 'rgba(47,140,255,0.16)' : '#0f1624';
        row.style.borderColor = active ? 'rgba(123,188,255,0.42)' : 'rgba(255,255,255,0.06)';
      });

      scriptFlow.querySelectorAll<HTMLElement>('.flow-rule').forEach(rule => {
        rule.style.outline = 'none';
        rule.style.boxShadow = 'none';
      });
      if (selectedCharId) {
        const activeRuleId = replayState.activeRuleByCharId[selectedCharId];
        if (activeRuleId) {
          const activeRule = scriptFlow.querySelector<HTMLElement>(`.flow-rule[data-rule-id="${activeRuleId}"]`);
          if (activeRule) {
            activeRule.style.outline = '2px solid #2f8cff';
            activeRule.style.boxShadow = '0 0 0 1px rgba(47,140,255,0.2)';
          }
        }
      }
    }

    marks.forEach(mark => {
      const marker = document.createElement('button');
      marker.type = 'button';
      marker.title = mark.label;
      marker.style.cssText = [
        'position:absolute',
        'top:4px',
        'width:10px',
        'height:16px',
        'border:none',
        'border-radius:999px',
        `background:${markColor(mark.kind)}`,
        'cursor:pointer',
        `left:calc(${replay.durationMs > 0 ? (mark.t / replay.durationMs) * 100 : 0}% - 5px)`,
      ].join(';');
      marker.addEventListener('click', () => {
        currentTime = mark.t;
        render();
      });
      markerTrack.appendChild(marker);
    });

    back5Btn.addEventListener('click', () => {
      currentTime = Math.max(0, currentTime - 5000);
      render();
    });
    back1Btn.addEventListener('click', () => {
      currentTime = Math.max(0, currentTime - 1000);
      render();
    });
    playBtn.addEventListener('click', () => setPlaying(!playing));
    forward1Btn.addEventListener('click', () => {
      currentTime = Math.min(replay.durationMs, currentTime + 1000);
      render();
    });
    forward5Btn.addEventListener('click', () => {
      currentTime = Math.min(replay.durationMs, currentTime + 5000);
      render();
    });

    closeBtn.addEventListener('click', () => {
      setPlaying(false);
      stage?.destroy();
      overlay.remove();
      resolve();
    });

    syncSpeedButtons();
    renderScriptTabs();
    render();
  });
}
