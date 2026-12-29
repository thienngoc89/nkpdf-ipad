const CACHE_NAME = 'nkpdf-ipad-v20261229.144906';
const RUBIK_CACHE_NAME = 'nkpdf-rubik-v20261229.144906';
const ASSETS = [
  './',
  './index.html',
  './tv.html',
  './styles.css',
  './icons_nkpdf.js',
  './pwa_telemetry.js',
  './dynamics/core.js',
  './dynamics/renderer.js',
  './dynamics/panel.js',
  './dynamics/models/s01_horizontal.js',
  './dynamics/models/s02_incline.js',
  './dynamics/models/s03_multi_surface.js',
  './dynamics/models/s04_piecewise_force.js',
  './dynamics/models/s05_connected_flat.js',
  './dynamics/models/ptl_force_analysis.js',
  './dynamics/models/projectile_motion.js',
  './dynamics/index.js',
  './measurement/core.js',
  './measurement/transform.js',
  './measurement/theme.js',
  './measurement/serialization.js',
  './measurement/registry.js',
  './measurement/panel.js',
  './measurement/components/linear_scale.js',
  './measurement/components/arc_dial.js',
  './measurement/components/needle.js',
  './measurement/components/guide_lines.js',
  './measurement/components/spring_coil.js',
  './measurement/components/digital_display.js',
  './measurement/components/liquid_column.js',
  './measurement/components/coord_axes.js',
  './measurement/components/safety_icons.js',
  './measurement/models/c01_ruler.js',
  './measurement/models/c02_caliper_micrometer.js',
  './measurement/models/c03_analog_meter.js',
  './measurement/models/c04_multimeter.js',
  './measurement/models/c05_thermometer.js',
  './measurement/models/c06_scale_balance.js',
  './measurement/models/c07_dynamometer.js',
  './measurement/models/c08_stopwatch.js',
  './measurement/models/c09_graduated_cylinder.js',
  './measurement/models/c10_power_supply.js',
  './measurement/models/c11_water_heating.js',
  './measurement/models/c12_parallax_zero.js',
  './measurement/models/c13_accuracy_precision.js',
  './measurement/models/c14_interval_axis.js',
  './measurement/models/c15_experimental_graph.js',
  './measurement/models/c16_error_calculator.js',
  './measurement/models/c17_safety_symbols.js',
  './measurement/models/c18_two_body_drop.js',
  './measurement/models/c19_research_flowchart.js',
  './measurement/index.js',
  './kinematics/core.js',
  './kinematics/motion_solver.js',
  './kinematics/event_solver.js',
  './kinematics/graph_engine.js',
  './kinematics/relative_velocity.js',
  './kinematics/time_controller.js',
  './kinematics/serialization.js',
  './kinematics/components/vehicle.js',
  './kinematics/components/lab_apparatus.js',
  './kinematics/renderer.js',
  './kinematics/panel.js',
  './kinematics/models/kin01_displacement.js',
  './kinematics/models/kin02_avg_speed.js',
  './kinematics/models/kin03_speed_lab.js',
  './kinematics/models/kin04_river_boat.js',
  './kinematics/models/kin05_relative_vel.js',
  './kinematics/models/kin06_uniform_1d.js',
  './kinematics/models/kin07_two_cars_uni.js',
  './kinematics/models/kin08_accel_1d.js',
  './kinematics/models/kin09_two_cars_acc.js',
  './kinematics/models/kin10_graphs_brake.js',
  './kinematics/models/kin11_free_fall.js',
  './kinematics/models/kin12_gravity_lab.js',
  './kinematics/index.js',
  './oscillation_waves/core.js',
  './oscillation_waves/harmonic_solver.js',
  './oscillation_waves/wave_solver.js',
  './oscillation_waves/serialization.js',
  './oscillation_waves/renderer.js',
  './oscillation_waves/panel.js',
  './oscillation_waves/models/osc01_circle_shm.js',
  './oscillation_waves/models/osc02_xva_graphs.js',
  './oscillation_waves/models/osc03_spring_pendulum.js',
  './oscillation_waves/models/osc04_simple_pendulum.js',
  './oscillation_waves/models/osc05_energy_shm.js',
  './oscillation_waves/models/osc06_damped_resonance.js',
  './oscillation_waves/models/osc07_superposition.js',
  './oscillation_waves/models/wav01_wave_motion.js',
  './oscillation_waves/models/wav02_sound_oscilloscope.js',
  './oscillation_waves/models/wav03_em_wave.js',
  './oscillation_waves/models/wav04_water_interference.js',
  './oscillation_waves/models/wav05_young_light.js',
  './oscillation_waves/models/wav06_standing_wave.js',
  './oscillation_waves/models/wav07_resonance_tube.js',
  './oscillation_waves/index.js',
  './vl12_lab/core.js',
  './vl12_lab/thermal_solver.js',
  './vl12_lab/gas_solver.js',
  './vl12_lab/magnetism_solver.js',
  './vl12_lab/nuclear_solver.js',
  './vl12_lab/serialization.js',
  './vl12_lab/renderer.js',
  './vl12_lab/panel.js',
  './vl12_lab/models/thm01_matter_phases.js',
  './vl12_lab/models/thm02_first_law_joule.js',
  './vl12_lab/models/thm03_temp_scales.js',
  './vl12_lab/models/thm04_calorimetry_labs.js',
  './vl12_lab/models/thm05_phase_curve_balance.js',
  './vl12_lab/models/gas01_kinetic_theory.js',
  './vl12_lab/models/gas02_boyle_isotherm.js',
  './vl12_lab/models/gas03_charles_isobar.js',
  './vl12_lab/models/gas04_state_cycles_3axes.js',
  './vl12_lab/models/gas05_mercury_tube_bubble.js',
  './vl12_lab/models/mag01_field_lines_rhr.js',
  './vl12_lab/models/mag02_lorentz_balance_rails.js',
  './vl12_lab/models/mag03_flux_cases.js',
  './vl12_lab/models/mag04_faraday_lenz_rod.js',
  './vl12_lab/models/mag05_ac_generator.js',
  './vl12_lab/models/mag06_transformer_grid_apps.js',
  './vl12_lab/models/mag07_em_field_maxwell.js',
  './vl12_lab/models/nuc01_rutherford_nucleus.js',
  './vl12_lab/models/nuc02_binding_energy_rxn.js',
  './vl12_lab/models/nuc03_radioactivity_rays.js',
  './vl12_lab/models/nuc04_fission_fusion_reactor.js',
  './vl12_lab/index.js',
  './ink_engine.js',
  './phys_horiz_customizer.js',
  './app.js',
  './cloud_drive.js',
  './camera_audio.js',
  './manifest.json',
  './sample.pdf',
  './de_vat_ly/catalog.json',
  './de_toan/catalog.json',
  './de_hoa/catalog.json',
  './video_ly/catalog.json',
  './icons/icon.svg',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './assets/cam_bg/bg_chalkboard.jpg',
  './assets/cam_bg/bg_greenboard.jpg',
  './assets/cam_bg/bg_studio_blue.jpg',
  './assets/cam_bg/bg_classroom_warm.jpg',
  './vendor/pdf.min.js',
  './vendor/pdf.worker.min.js',
  './vendor/pdf-lib.min.js',
  './vendor/katex.min.js',
  './vendor/katex.min.css',
  './vendor/mqtt.min.js',
  './kho_hinh/Toan_Hoc/Do_Thi/Do_thi_Parabol.png',
  './kho_hinh/Toan_Hoc/Hinh_Khong_Gian/Chop_tam_giac_S_ABC.png',
  './kho_hinh/Toan_Hoc/Hinh_Khong_Gian/Chop_tu_giac_S_ABCD.png',
  './kho_hinh/Toan_Hoc/Hinh_Phang/Duong_tron_luong_giac_Oxy.png',
  './kho_hinh/Toan_Hoc/Hinh_Phang/Hinh_binh_hanh_ABCD.png',
  './kho_hinh/Vat_Ly/Co_Hoc/Chuyen_dong_nem_ngang.png',
  './kho_hinh/Vat_Ly/Co_Hoc/Chuyen_dong_nem_xien.png',
  './kho_hinh/Vat_Ly/Co_Hoc/Con_lac_don.png',
  './kho_hinh/Vat_Ly/Co_Hoc/Con_lac_don_dao_dong.png',
  './kho_hinh/Vat_Ly/Co_Hoc/Con_lac_lo_xo_nam_ngang.png',
  './kho_hinh/Vat_Ly/Co_Hoc/Con_lac_lo_xo_thang_dung.png',
  './kho_hinh/Vat_Ly/Dao_Dong_Song/Do_thi_sin_cos_dao_dong.png',
  './kho_hinh/Vat_Ly/Dao_Dong_Song/Giao_thoa_song_hai_nguon.png',
  './kho_hinh/Vat_Ly/Dao_Dong_Song/Song_dung_tren_day.png'
];

self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then(async (cache) => {
      for (const url of ASSETS) {
        try {
          await cache.add(url);
        } catch (_) {}
      }
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((keys) =>
      Promise.all(
        keys
          .filter((k) => k.startsWith('nkpdf-') && k !== CACHE_NAME && k !== RUBIK_CACHE_NAME)
          .map((k) => caches.delete(k))
      )
    ).then(() => self.clients.claim())
  );
});

self.addEventListener('fetch', (event) => {
  if (event.request.method !== 'GET') return;
  const reqUrl = new URL(event.request.url);
  if (reqUrl.pathname.toLowerCase().endsWith('.mp4')) return;
  const isRubik = reqUrl.pathname.includes('/rubik/');
  event.respondWith(
    fetch(event.request)
      .then((networkResp) => {
        if (networkResp && networkResp.status === 200) {
          const clone = networkResp.clone();
          const targetCache = isRubik ? RUBIK_CACHE_NAME : CACHE_NAME;
          caches.open(targetCache).then((cache) => cache.put(event.request, clone));
        }
        return networkResp;
      })
      .catch(async () => {
        const cached = await caches.match(event.request, { ignoreSearch: true });
        if (cached) return cached;
        if (event.request.mode === 'navigate') {
          if (isRubik) {
            const rubikIdx = await caches.match('./rubik/index.html', { ignoreSearch: true });
            if (rubikIdx) return rubikIdx;
            return new Response(
              '<!DOCTYPE html><html lang="vi"><meta charset="utf-8"><body style="font-family:sans-serif;background:#0f172a;color:#f8fafc;padding:24px"><h2>Gói Học Rubik chưa sẵn sàng Offline</h2><p>Vui lòng kết nối mạng và bấm "Tải gói Offline" trong mục Hồ sơ / Ngoại tuyến.</p></body></html>',
              { status: 503, headers: { 'Content-Type': 'text/html; charset=utf-8' } }
            );
          }
          return caches.match('./index.html', { ignoreSearch: true });
        }
        return Response.error();
      })
  );
});
