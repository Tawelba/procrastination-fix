(() => {
  const card = document.getElementById('focus-session');
  if (!card) return;

  const find = (selector) => card.querySelector(selector);
  const plan = find('[data-focus-plan]');
  const running = find('[data-focus-running]');
  const review = find('[data-focus-review]');
  const task = find('#focus-task');
  const action = find('#focus-action');
  const next = find('#focus-next');
  const saved = find('[data-saved-step]');
  const savedCopy = find('[data-saved-copy]');
  const clock = find('[data-focus-clock]');
  const pause = find('[data-pause-focus]');
  const status = find('[data-focus-status]');
  const resultAnnouncement = find('[data-focus-result-announcement]');
  const saveKey = 'procrastination-fix:next-step';
  const results = {
    elapsed: 'Focus session complete',
    finished: 'Task finished',
    stopped: 'Session ended early',
  };

  let deadline = null;
  let remaining = 0;
  let interval;

  function showSavedStep() {
    let value = '';
    try {
      value = (localStorage.getItem(saveKey) || '').slice(0, next.maxLength);
    } catch {
      // The timer and review still work when browser storage is blocked.
    }
    savedCopy.textContent = value;
    saved.hidden = !value;
  }

  function showTime() {
    const total = Math.ceil(remaining / 1000);
    const minutes = String(Math.floor(total / 60)).padStart(2, '0');
    const seconds = String(total % 60).padStart(2, '0');
    clock.textContent = `${minutes}:${seconds}`;
    clock.dateTime = `PT${total}S`;
  }

  function stopClock() {
    clearInterval(interval);
    deadline = null;
  }

  function finish(outcome) {
    if (running.hidden) return;
    const moveFocus = outcome !== 'elapsed' || running.contains(document.activeElement);
    stopClock();
    running.hidden = true;
    review.hidden = false;
    find('[data-session-result]').textContent = results[outcome];
    status.textContent = '';
    resultAnnouncement.textContent = results[outcome];
    if (moveFocus) next.focus();
    if (outcome === 'elapsed') document.dispatchEvent(new Event('focus-session-complete'));
  }

  function updateClock() {
    if (deadline === null) return;
    remaining = Math.max(0, deadline - Date.now());
    showTime();
    if (remaining === 0) finish('elapsed');
  }

  function startClock() {
    deadline = Date.now() + remaining;
    pause.textContent = 'Pause timer';
    find('[data-timer-label]').textContent = 'Time left';
    showTime();
    interval = setInterval(updateClock, 250);
  }

  plan.addEventListener('submit', (event) => {
    event.preventDefault();
    if (plan.hidden) return;

    const empty = [task, action].find((input) => !input.value.trim());
    if (empty) {
      status.textContent = 'Enter a task and a first action to start.';
      empty.focus();
      return;
    }

    const duration = find('[name="focus-duration"]:checked').value;
    remaining = (duration === '25' ? 25 : 5) * 60_000;
    find('[data-current-task]').textContent = task.value.trim();
    find('[data-current-action]').textContent = action.value.trim();
    status.textContent = '';
    plan.hidden = true;
    running.hidden = false;
    startClock();
    pause.focus();
    document.dispatchEvent(new Event('focus-session-start'));
  });

  pause.addEventListener('click', () => {
    if (deadline === null) {
      startClock();
      status.textContent = 'Timer resumed.';
      return;
    }
    updateClock();
    if (running.hidden) return;
    stopClock();
    pause.textContent = 'Resume timer';
    find('[data-timer-label]').textContent = 'Paused';
    status.textContent = 'Timer paused.';
  });

  find('[data-finish-focus]').addEventListener('click', () => finish('finished'));
  find('[data-end-focus]').addEventListener('click', () => {
    updateClock();
    finish('stopped');
  });
  document.addEventListener('visibilitychange', updateClock);
  window.addEventListener('pageshow', updateClock);

  function readNextStep() {
    const value = next.value.trim();
    if (!value) {
      status.textContent = 'Enter a next step first.';
      next.focus();
    }
    return value;
  }

  review.addEventListener('submit', (event) => {
    event.preventDefault();
    const value = readNextStep();
    if (!value) return;
    try {
      localStorage.setItem(saveKey, value);
      status.textContent = 'Next step saved in this browser.';
    } catch {
      status.textContent = 'This browser could not save your step. You can copy it instead.';
    }
  });

  find('[data-copy-step]').addEventListener('click', async () => {
    const value = readNextStep();
    if (!value) return;
    try {
      await navigator.clipboard.writeText(value);
      status.textContent = 'Next step copied.';
    } catch {
      next.select();
      status.textContent = 'Your next step is selected. Use your device’s copy command.';
    }
  });

  find('[data-use-step]').addEventListener('click', () => {
    action.value = savedCopy.textContent;
    (task.value.trim() ? action : task).focus();
  });

  find('[data-forget-step]').addEventListener('click', () => {
    try {
      localStorage.removeItem(saveKey);
      showSavedStep();
      status.textContent = 'Saved step removed.';
      task.focus();
    } catch {
      status.textContent = 'This browser could not remove your saved step.';
    }
  });

  find('[data-reset-focus]').addEventListener('click', () => {
    review.reset();
    plan.reset();
    review.hidden = true;
    plan.hidden = false;
    status.textContent = '';
    resultAnnouncement.textContent = '';
    showSavedStep();
    task.focus();
  });

  showSavedStep();
  plan.hidden = false;
})();
