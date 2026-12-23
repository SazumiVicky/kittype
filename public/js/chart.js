const sazumi_make = (sazumi_name, sazumi_attributes) => {
  const sazumi_item = document.createElementNS('http://www.w3.org/2000/svg', sazumi_name);
  Object.entries(sazumi_attributes).forEach(([sazumi_key, sazumi_value]) => sazumi_item.setAttribute(sazumi_key, sazumi_value));
  return sazumi_item;
};

function sazumi_findStep(sazumi_top) {
  const sazumi_rough = Math.max(sazumi_top / 3, 1);
  const sazumi_power = 10 ** Math.floor(Math.log10(sazumi_rough));
  return [1, 2, 5, 10].find((sazumi_size) => sazumi_size * sazumi_power >= sazumi_rough) * sazumi_power;
}

function sazumi_startChart(sazumi_figure) {
  const sazumi_plot = sazumi_figure.querySelector('[data-plot]');
  const sazumi_tip = sazumi_figure.querySelector('[data-tip]');
  const sazumi_points = JSON.parse(sazumi_figure.dataset.points);
  const sazumi_isBar = sazumi_figure.dataset.chart === 'bar';
  const sazumi_step = sazumi_findStep(Math.max(...sazumi_points.map(([, sazumi_value]) => sazumi_value)));
  const sazumi_top = Math.max(sazumi_step, Math.ceil(Math.max(...sazumi_points.map(([, sazumi_value]) => sazumi_value)) / sazumi_step) * sazumi_step);
  let sazumi_active = -1;
  let sazumi_spots = [];
  let sazumi_marks = [];
  let sazumi_cursor;

  function sazumi_show(sazumi_index) {
    sazumi_marks[sazumi_active]?.classList.remove('is-active');
    sazumi_active = sazumi_index;
    sazumi_tip.hidden = sazumi_index < 0;
    sazumi_cursor.setAttribute('visibility', sazumi_index < 0 ? 'hidden' : 'visible');
    if (sazumi_index < 0) return;
    const [sazumi_x, sazumi_y] = sazumi_spots[sazumi_index];
    const [sazumi_label, sazumi_value] = sazumi_points[sazumi_index];
    sazumi_marks[sazumi_index]?.classList.add('is-active');
    sazumi_cursor.setAttribute('transform', `translate(${sazumi_x} 0)`);
    sazumi_cursor.querySelector('circle')?.setAttribute('cy', sazumi_y);
    sazumi_tip.querySelector('strong').textContent = `${sazumi_value} ${sazumi_figure.dataset.unit}`;
    sazumi_tip.querySelector('span').textContent = sazumi_label;
    const sazumi_left = Math.max(0, Math.min(sazumi_plot.clientWidth - sazumi_tip.offsetWidth, sazumi_x - sazumi_tip.offsetWidth / 2));
    const sazumi_above = sazumi_y - sazumi_tip.offsetHeight - 12;
    sazumi_tip.style.transform = `translate(${sazumi_left}px, ${sazumi_above < 0 ? sazumi_y + 14 : sazumi_above}px)`;
  }

  function sazumi_draw() {
    const { clientWidth: sazumi_width, clientHeight: sazumi_height } = sazumi_plot;
    if (!sazumi_width) return;
    const sazumi_left = 36;
    const sazumi_right = sazumi_width - 8;
    const sazumi_base = sazumi_height - 26;
    const sazumi_band = (sazumi_right - sazumi_left) / sazumi_points.length;
    const sazumi_placeY = (sazumi_value) => sazumi_base - (sazumi_value / sazumi_top) * (sazumi_base - 10);
    const sazumi_svg = sazumi_make('svg', { width: sazumi_width, height: sazumi_height, class: 'chart', 'aria-hidden': 'true' });
    const sazumi_write = (sazumi_text, sazumi_x, sazumi_y, sazumi_anchor) => {
      const sazumi_label = sazumi_make('text', { x: sazumi_x, y: sazumi_y, 'text-anchor': sazumi_anchor });
      sazumi_label.textContent = sazumi_text;
      sazumi_svg.append(sazumi_label);
    };
    for (let sazumi_tick = 0; sazumi_tick <= sazumi_top; sazumi_tick += sazumi_step) {
      const sazumi_y = Math.round(sazumi_placeY(sazumi_tick)) + 0.5;
      sazumi_svg.append(sazumi_make('line', { x1: sazumi_left, x2: sazumi_right, y1: sazumi_y, y2: sazumi_y, class: 'chart-grid' }));
      sazumi_write(sazumi_tick, sazumi_left - 8, sazumi_y + 4, 'end');
    }
    sazumi_spots = sazumi_points.map(([, sazumi_value], sazumi_index) => [sazumi_left + sazumi_band * (sazumi_index + 0.5), sazumi_placeY(sazumi_value)]);
    sazumi_write(sazumi_points[0][0], sazumi_left, sazumi_height - 4, 'start');
    sazumi_write(sazumi_points.at(-1)[0], sazumi_right, sazumi_height - 4, 'end');
    sazumi_cursor = sazumi_make('g', { visibility: 'hidden' });
    if (sazumi_isBar) {
      const sazumi_size = Math.min(24, sazumi_band - 2);
      sazumi_marks = sazumi_spots.map(([sazumi_x, sazumi_y]) => {
        const sazumi_round = Math.min(4, sazumi_base - sazumi_y);
        return sazumi_make('path', {
          class: 'chart-bar',
          d: `M${sazumi_x - sazumi_size / 2} ${sazumi_base}V${sazumi_y + sazumi_round}q0 ${-sazumi_round} ${sazumi_round} ${-sazumi_round}h${sazumi_size - sazumi_round * 2}q${sazumi_round} 0 ${sazumi_round} ${sazumi_round}V${sazumi_base}Z`
        });
      });
      sazumi_svg.append(...sazumi_marks);
    } else {
      const sazumi_path = sazumi_spots.map((sazumi_spot) => sazumi_spot.join(' ')).join('L');
      sazumi_cursor.append(sazumi_make('line', { y1: 10, y2: sazumi_base, class: 'chart-cursor' }), sazumi_make('circle', { r: 5, class: 'chart-dot' }));
      sazumi_svg.append(
        sazumi_make('path', { d: `M${sazumi_spots[0][0]} ${sazumi_base}L${sazumi_path}V${sazumi_base}Z`, class: 'chart-area' }),
        sazumi_make('path', { d: `M${sazumi_path}`, class: 'chart-line' }),
        sazumi_make('circle', { cx: sazumi_spots.at(-1)[0], cy: sazumi_spots.at(-1)[1], r: 5, class: 'chart-dot' })
      );
    }
    sazumi_svg.append(sazumi_cursor);
    sazumi_plot.replaceChildren(sazumi_svg);
    sazumi_show(-1);
  }

  const sazumi_point = (sazumi_event) => {
    const sazumi_x = sazumi_event.clientX - sazumi_plot.getBoundingClientRect().left - 36;
    const sazumi_index = Math.floor((sazumi_x / (sazumi_plot.clientWidth - 44)) * sazumi_points.length);
    sazumi_show(Math.max(0, Math.min(sazumi_points.length - 1, sazumi_index)));
  };
  sazumi_plot.addEventListener('pointermove', sazumi_point);
  sazumi_plot.addEventListener('pointerdown', sazumi_point);
  sazumi_plot.addEventListener('pointerleave', (sazumi_event) => {
    if (sazumi_event.pointerType === 'mouse') sazumi_show(-1);
  });
  sazumi_plot.addEventListener('blur', () => sazumi_show(-1));
  sazumi_plot.addEventListener('keydown', (sazumi_event) => {
    const sazumi_move = { ArrowLeft: -1, ArrowRight: 1 }[sazumi_event.key];
    if (!sazumi_move) return;
    sazumi_event.preventDefault();
    sazumi_show(sazumi_active < 0 ? sazumi_points.length - 1 : Math.max(0, Math.min(sazumi_points.length - 1, sazumi_active + sazumi_move)));
  });
  new ResizeObserver(sazumi_draw).observe(sazumi_plot);
}

document.querySelectorAll('[data-chart]').forEach(sazumi_startChart);
