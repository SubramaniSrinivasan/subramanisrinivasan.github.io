function setupNavigation() {
  const toggle = document.querySelector('.menu-toggle');
  const links = [...document.querySelectorAll('#navigation a')];
  const sections = links.map(link => document.querySelector(link.hash));

  toggle.addEventListener('click', () => {
    toggle.setAttribute('aria-expanded', toggle.getAttribute('aria-expanded') !== 'true');
  });
  document.addEventListener('click', event => {
    if (!toggle.contains(event.target)) toggle.setAttribute('aria-expanded', 'false');
  });
  document.addEventListener('keydown', event => {
    if (event.key === 'Escape' && toggle.getAttribute('aria-expanded') === 'true') {
      toggle.setAttribute('aria-expanded', 'false');
      toggle.focus();
    }
  });

  function markSection() {
    const atEnd = window.scrollY + window.innerHeight >= document.documentElement.scrollHeight - 2;
    let current = 0;
    sections.forEach((section, index) => {
      if (atEnd || section.getBoundingClientRect().top <= 115) current = index;
    });
    if (links[current].hasAttribute('aria-current')) return;
    links.forEach(link => link.removeAttribute('aria-current'));
    links[current].setAttribute('aria-current', 'location');
  }
  window.addEventListener('scroll', markSection, { passive: true });
  markSection();
}

function setupRollout() {
  const panel = document.querySelector('#rollout');
  const stages = panel.querySelectorAll('.stages li');
  const scenario = panel.querySelector('select');
  const run = panel.querySelector('.run');
  const feedback = panel.querySelector('.feedback');
  const initialMessage = feedback.textContent;
  const steps = [
    'Submitting a request for the sample model...',
    'Request accepted. Preparing compute resources...',
    'Model started. Checking whether it can serve requests...'
  ];
  let timer;

  function advance(step) {
    const finished = step === steps.length;
    const failed = finished && scenario.value === 'failure';
    stages.forEach((stage, index) => {
      if (failed && index === steps.length - 1) stage.className = 'failed';
      else if (index < step) stage.className = 'done';
      else stage.className = index === step ? 'active' : '';
    });

    if (finished) {
      feedback.textContent = failed
        ? 'Health check failed. The model started but is not ready for traffic.'
        : 'Healthy. The model is ready to serve requests.';
      scenario.disabled = run.disabled = false;
      run.textContent = 'Run again';
    } else {
      feedback.textContent = steps[step];
      timer = setTimeout(() => advance(step + 1), 800);
    }
  }

  function reset() {
    clearTimeout(timer);
    scenario.disabled = run.disabled = false;
    run.textContent = 'Deploy model';
    feedback.textContent = initialMessage;
    stages.forEach(stage => stage.className = '');
  }

  run.addEventListener('click', () => {
    scenario.disabled = run.disabled = true;
    run.textContent = 'Deploying...';
    advance(0);
  });
  scenario.addEventListener('change', reset);
  panel.querySelector('.reset').addEventListener('click', () => {
    scenario.value = 'normal';
    reset();
  });
  panel.hidden = false;
}

function setupBenchmark() {
  const panel = document.querySelector('#bandwidth');
  const buttons = panel.querySelectorAll('.segments button');
  const samples = [
    [42, 65, 62, 78, 71, 68, 80, 84, 75, 70, 76, 79],
    [66, 112, 106, 146, 158, 139, 162, 173, 155, 178, 165, 174],
    [114, 146, 167, 180, 173, 190, 186, 195, 172, 189, 192, 194]
  ];

  function compare(index) {
    const data = samples[index];
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', i === index));
    const average = data.reduce((sum, value) => sum + value, 0) / data.length;
    panel.querySelector('#mean').textContent = average.toFixed(1);
    panel.querySelector('#peak').textContent = Math.max(...data);

    // Keep the same 0-200 Gb/s scale across all three message sizes.
    const points = data.map((value, i) => [6 + i * 468 / (data.length - 1), 110 - value * 104 / 200]);
    const line = `M${points.join(' L')}`;
    panel.querySelector('#line-path').setAttribute('d', line);
    panel.querySelector('#area-path').setAttribute('d', `${line} L474 110 H6 Z`);
    panel.querySelector('#last-sample').setAttribute('cy', points[points.length - 1][1]);
  }
  buttons.forEach((button, i) => button.addEventListener('click', () => compare(i)));
  compare(1);
  panel.hidden = false;
}

function setupLedger() {
  const panel = document.querySelector('#ledger');
  const table = panel.querySelector('tbody');
  const feedback = panel.querySelector('.feedback');
  const correction = panel.querySelector('#correct');
  const original = { revision: 1, minutes: [10, 12, 18] };
  const revised = { revision: 2, minutes: [10, 12] };
  const history = new Map();
  let latest;
  let replays;

  function publish(report) {
    if (history.has(report.revision)) {
      replays++;
      feedback.textContent = `Replay ${replays}: revision ${report.revision} already exists. No rows added.`;
      return;
    }

    history.set(report.revision, report);
    latest = report;
    replays = 0;
    table.replaceChildren();
    for (const { revision, minutes } of history.values()) {
      const total = minutes.reduce((sum, duration) => sum + duration, 0);
      const status = revision === latest.revision ? 'Current' : 'Previous';
      const row = table.insertRow();
      for (const value of [`v${revision}`, minutes.length, `${total} min`, status]) {
        row.insertCell().textContent = value;
      }
    }
    correction.disabled = report === revised;
    feedback.textContent = report === revised
      ? 'One server removed. Only the new total of 22 server-minutes counts.'
      : 'One report stored. Replay it to test duplicate handling.';
  }

  panel.querySelector('#replay').addEventListener('click', () => publish(latest));
  correction.addEventListener('click', () => publish(revised));
  panel.querySelector('.reset').addEventListener('click', () => {
    history.clear();
    publish(original);
  });
  publish(original);
  panel.hidden = false;
}

setupRollout();
setupBenchmark();
setupLedger();
setupNavigation();
