(function () {
  function iniciarHolograma() {
    const canvas = document.getElementById("canvas-holograma");
    if (!canvas) return;
    const ctx = canvas.getContext("2d");
    if (!ctx) return;

    const ANCHO = 260;
    const ALTO = 380;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    canvas.width = ANCHO * dpr;
    canvas.height = ALTO * dpr;
    canvas.style.width = `${ANCHO}px`;
    canvas.style.height = `${ALTO}px`;
    canvas.style.position = "relative";
    canvas.style.zIndex = "2";
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const estado3D = {
      tiempo: 0,
      mouseX: 0,
      mouseY: 0,
      rotYActual: 0,
      rotXActual: 0.05,
      pulsoColumna: 0,
      tiempoHabla: 0,
      tiempoSaludo: 0,
    };

    const particulas = Array.from({ length: 18 }, (_, i) => ({
      angulo: (i / 18) * Math.PI * 2,
      radio: 0.25 + (i % 5) * 0.11,
      y: -1.45 + (i % 9) * 0.34,
      velocidad: 0.18 + (i % 4) * 0.07,
      tamano: 1.3 + (i % 3) * 0.6,
    }));

    function proyectar(x, y, z, rotY, rotX, flotarY) {
      const cosY = Math.cos(rotY);
      const sinY = Math.sin(rotY);
      const x1 = x * cosY + z * sinY;
      const z1 = -x * sinY + z * cosY;

      const cosX = Math.cos(rotX);
      const sinX = Math.sin(rotX);
      const y2 = (y + flotarY) * cosX - z1 * sinX;
      const z2 = (y + flotarY) * sinX + z1 * cosX;

      const camZ = 4.65;
      const focal = 455;
      const escala = focal / (camZ - z2);
      return {
        x: ANCHO / 2 + x1 * escala,
        y: ALTO / 2 + 8 - y2 * escala,
        z: z2,
        escala,
      };
    }

    function agregarHueso(lista, p1, p2, grosor, brillo) {
      lista.push({
        tipo: "hueso",
        p1,
        p2,
        grosor,
        brillo: brillo || 1,
        z: (p1.z + p2.z) * 0.5,
      });
    }

    function agregarNodo(lista, p, radio, brillo, relleno) {
      lista.push({
        tipo: "nodo",
        p,
        radio,
        brillo: brillo || 1,
        relleno: Boolean(relleno),
        z: p.z,
      });
    }

    function agregarCurva(lista, puntos, grosor, brillo, cerrar) {
      let sumaZ = 0;
      for (let i = 0; i < puntos.length; i++) sumaZ += puntos[i].z;
      lista.push({
        tipo: "curva",
        puntos,
        grosor,
        brillo: brillo || 1,
        cerrar: Boolean(cerrar),
        z: sumaZ / puntos.length,
      });
    }

    function dibujarEscena(delta) {
      estado3D.tiempo += delta;
      if (estado3D.tiempoHabla > 0) estado3D.tiempoHabla = Math.max(0, estado3D.tiempoHabla - delta);
      if (estado3D.tiempoSaludo > 0) estado3D.tiempoSaludo = Math.max(0, estado3D.tiempoSaludo - delta);
      if (estado3D.pulsoColumna > 0) {
        estado3D.pulsoColumna += delta * 1.45;
        if (estado3D.pulsoColumna > 1.3) estado3D.pulsoColumna = 0;
      }

      const t = estado3D.tiempo;
      const respiracion = Math.sin(t * 2.2);
      const flotarY = Math.sin(t * 1.6) * 0.032;
      const rotYObjetivo = Math.sin(t * 0.65) * 0.34 + estado3D.mouseX * 0.38;
      const rotXObjetivo = 0.05 + Math.sin(t * 0.9) * 0.04 - estado3D.mouseY * 0.14;
      estado3D.rotYActual += (rotYObjetivo - estado3D.rotYActual) * 0.08;
      estado3D.rotXActual += (rotXObjetivo - estado3D.rotXActual) * 0.08;

      const rY = estado3D.rotYActual;
      const rX = estado3D.rotXActual;
      const P = (x, y, z) => proyectar(x, y, z, rY, rX, flotarY);

      ctx.clearRect(0, 0, ANCHO, ALTO);

      const elementos = [];

      [0.64, 0.44].forEach((radio, idx) => {
        const anillo = [];
        const pasos = 28;
        for (let i = 0; i < pasos; i++) {
          const a = (i / pasos) * Math.PI * 2 + t * (idx === 0 ? 0.5 : -0.8);
          anillo.push(P(Math.cos(a) * radio, -1.5, Math.sin(a) * radio));
        }
        agregarCurva(elementos, anillo, idx === 0 ? 1.6 : 1.2, 0.72, true);
      });

      const cabCabezaY = 1.37 + respiracion * 0.008;
      const inclinacionCabeza = estado3D.tiempoSaludo > 0 ? Math.sin(t * 10) * 0.04 : Math.sin(t * 1.1) * 0.015;
      const aperturaMandibula = estado3D.tiempoHabla > 0 ? Math.abs(Math.sin(t * 15)) * 0.045 : 0;

      for (let m = 0; m < 4; m++) {
        const angM = (m / 4) * Math.PI;
        const arco = [];
        for (let s = 0; s <= 12; s++) {
          const phi = (s / 12) * Math.PI;
          const rxC = 0.165 * Math.sin(phi) * Math.cos(angM);
          const rzC = 0.185 * Math.sin(phi) * Math.sin(angM);
          const ryC = 0.195 * Math.cos(phi);
          arco.push(P(rxC + inclinacionCabeza, cabCabezaY + ryC, rzC));
        }
        agregarCurva(elementos, arco, 1.45, 0.95, false);
      }

      [-0.08, 0.02, 0.11].forEach((offsetY, idx) => {
        const rad = idx === 1 ? 0.168 : 0.14;
        const aro = [];
        for (let s = 0; s < 16; s++) {
          const a = (s / 16) * Math.PI * 2;
          aro.push(P(Math.cos(a) * rad + inclinacionCabeza, cabCabezaY + offsetY, Math.sin(a) * (rad + 0.015)));
        }
        agregarCurva(elementos, aro, 1.2, 0.85, true);
      });

      const ojoIzq = P(-0.062 + inclinacionCabeza, cabCabezaY - 0.015, 0.165);
      const ojoDer = P(0.062 + inclinacionCabeza, cabCabezaY - 0.015, 0.165);
      const narizTop = P(inclinacionCabeza, cabCabezaY - 0.04, 0.175);
      const narizIzq = P(-0.022 + inclinacionCabeza, cabCabezaY - 0.085, 0.17);
      const narizDer = P(0.022 + inclinacionCabeza, cabCabezaY - 0.085, 0.17);
      agregarNodo(elementos, ojoIzq, 3.8, 1.35, false);
      agregarNodo(elementos, ojoDer, 3.8, 1.35, false);
      agregarCurva(elementos, [narizTop, narizIzq, narizDer], 1.2, 1.05, true);

      const mandibula = [
        P(-0.115 + inclinacionCabeza, cabCabezaY - 0.08, 0.05),
        P(-0.085 + inclinacionCabeza, cabCabezaY - 0.185 - aperturaMandibula, 0.125),
        P(0 + inclinacionCabeza, cabCabezaY - 0.215 - aperturaMandibula, 0.155),
        P(0.085 + inclinacionCabeza, cabCabezaY - 0.185 - aperturaMandibula, 0.125),
        P(0.115 + inclinacionCabeza, cabCabezaY - 0.08, 0.05),
      ];
      agregarCurva(elementos, mandibula, 2.1, 1.2, false);

      const numVertebras = 16;
      const puntosColumna = [];
      for (let i = 0; i < numVertebras; i++) {
        const frac = i / (numVertebras - 1);
        const yV = 1.13 - frac * 1.18 + respiracion * 0.006 * (1 - frac);
        const zCurva = Math.sin(frac * Math.PI * 2.1) * 0.048 - 0.05;
        const pV = P(0, yV, zCurva);
        puntosColumna.push(pV);

        let brilloV = 1.2;
        if (estado3D.pulsoColumna > 0) {
          const dist = Math.abs((1 - frac) - estado3D.pulsoColumna);
          if (dist < 0.22) brilloV = 2.2;
        }
        agregarNodo(elementos, pV, 2.8 + (frac > 0.65 ? 0.8 : 0), brilloV, true);
        if (i > 0) {
          agregarHueso(elementos, puntosColumna[i - 1], pV, 3.0, brilloV);
        }
      }

      const expResp = 1 + respiracion * 0.045;
      const estTop = P(0, 0.94 + respiracion * 0.012, 0.17 * expResp);
      const estBot = P(0, 0.52 + respiracion * 0.01, 0.185 * expResp);
      agregarHueso(elementos, estTop, estBot, 3.3, 1.25);

      const radiosCostillas = [0.22, 0.27, 0.30, 0.31, 0.295, 0.265, 0.225];
      radiosCostillas.forEach((radX, idx) => {
        const yEsp = 0.91 - idx * 0.072 + respiracion * 0.01;
        const zEsp = -0.07;
        const radZ = (0.175 + (idx < 4 ? idx * 0.014 : (6 - idx) * 0.012)) * expResp;
        const esFlotante = idx >= 5;

        [-1, 1].forEach((lado) => {
          const ptsCostilla = [];
          const segs = 10;
          for (let s = 0; s <= segs; s++) {
            const u = s / segs;
            const ang = -Math.PI / 2 + u * (esFlotante ? Math.PI * 0.78 : Math.PI);
            const cx3 = lado * Math.cos(ang) * radX * expResp;
            const cz3 = zEsp + (Math.sin(ang) + 1) * radZ * 0.68;
            const cy3 = yEsp - Math.sin(u * Math.PI) * 0.032;
            ptsCostilla.push(P(cx3, cy3, cz3));
          }
          agregarCurva(elementos, ptsCostilla, 1.85, 1.1, false);
        });
      });

      const baseCuello = P(0, 0.99 + respiracion * 0.012, 0.08);
      const hombroIzq = P(-0.37, 0.96 + respiracion * 0.016, -0.01);
      const hombroDer = P(0.37, 0.96 + respiracion * 0.016, -0.01);
      agregarHueso(elementos, baseCuello, hombroIzq, 2.8, 1.2);
      agregarHueso(elementos, baseCuello, hombroDer, 2.8, 1.2);
      agregarNodo(elementos, hombroIzq, 3.8, 1.25, true);
      agregarNodo(elementos, hombroDer, 3.8, 1.25, true);

      const sacroTop = P(0, -0.02, -0.04);
      const sacroBot = P(0, -0.21, -0.02);
      agregarHueso(elementos, sacroTop, sacroBot, 4.4, 1.25);

      [-1, 1].forEach((lado) => {
        const alaPelvis = [
          P(0, -0.04, -0.04),
          P(lado * 0.17, 0.02, -0.03),
          P(lado * 0.27, -0.06, 0.04),
          P(lado * 0.21, -0.20, 0.03),
          P(lado * 0.08, -0.23, 0.07),
          P(0, -0.20, 0.06),
        ];
        agregarCurva(elementos, alaPelvis, 2.4, 1.2, true);
      });

      const balanceoBrazo = Math.sin(t * 1.4) * 0.04;
      const codoIzq = P(-0.43, 0.50, -0.02 + balanceoBrazo);
      const munecaIzq = P(-0.46, 0.07, 0.06 + balanceoBrazo * 1.4);
      agregarHueso(elementos, hombroIzq, codoIzq, 3.0, 1.15);
      agregarHueso(elementos, codoIzq, munecaIzq, 2.4, 1.05);
      agregarNodo(elementos, codoIzq, 3.2, 1.2, true);
      agregarNodo(elementos, munecaIzq, 2.5, 1.15, true);
      [-0.03, 0, 0.03].forEach((dx) => {
        agregarHueso(elementos, munecaIzq, P(-0.46 + dx, -0.06, 0.08 + balanceoBrazo * 1.4), 1.2, 0.9);
      });

      let codoDer3D = [0.43, 0.50, -0.02 - balanceoBrazo];
      let munecaDer3D = [0.46, 0.07, 0.06 - balanceoBrazo * 1.4];
      if (estado3D.tiempoSaludo > 0) {
        const intensidad = Math.min(1, estado3D.tiempoSaludo / 0.45);
        const onda = Math.sin(t * 12) * 0.09 * intensidad;
        codoDer3D = [0.48, 0.68, 0.12];
        munecaDer3D = [0.56 + onda, 1.08, 0.24];
      }
      const codoDer = P(codoDer3D[0], codoDer3D[1], codoDer3D[2]);
      const munecaDer = P(munecaDer3D[0], munecaDer3D[1], munecaDer3D[2]);
      agregarHueso(elementos, hombroDer, codoDer, 3.0, 1.2);
      agregarHueso(elementos, codoDer, munecaDer, 2.4, 1.15);
      agregarNodo(elementos, codoDer, 3.2, 1.2, true);
      agregarNodo(elementos, munecaDer, 2.5, 1.2, true);
      [-0.03, 0, 0.03].forEach((dx) => {
        const dirDedo = estado3D.tiempoSaludo > 0 ? 0.11 : -0.13;
        agregarHueso(
          elementos,
          munecaDer,
          P(munecaDer3D[0] + dx, munecaDer3D[1] + dirDedo, munecaDer3D[2] + 0.02),
          1.2,
          0.95
        );
      });

      [-1, 1].forEach((lado) => {
        const cadera = P(lado * 0.18, -0.17, 0.01);
        const rodilla = P(lado * 0.19, -0.78, 0.03);
        const tobillo = P(lado * 0.20, -1.36, -0.02);
        const puntaPie = P(lado * 0.22, -1.43, 0.18);
        const talon = P(lado * 0.19, -1.43, -0.08);

        agregarNodo(elementos, cadera, 3.8, 1.25, true);
        agregarHueso(elementos, cadera, rodilla, 3.8, 1.2);
        agregarNodo(elementos, rodilla, 3.6, 1.3, true);
        agregarHueso(elementos, rodilla, tobillo, 3.0, 1.1);
        agregarNodo(elementos, tobillo, 2.7, 1.15, true);
        agregarHueso(elementos, talon, puntaPie, 2.3, 1.0);
      });

      elementos.sort((a, b) => a.z - b.z);

      ctx.save();
      ctx.lineCap = "round";
      ctx.lineJoin = "round";
      ctx.shadowColor = "rgba(56, 189, 248, 0.85)";
      ctx.shadowBlur = 7;

      for (let i = 0; i < elementos.length; i++) {
        const el = elementos[i];
        const factorProf = Math.max(0.45, Math.min(1, 0.72 + el.z * 0.6));
        const alfa = Math.min(1, factorProf * el.brillo);

        if (el.tipo === "hueso") {
          ctx.strokeStyle = `rgba(56, 189, 248, ${alfa * 0.48})`;
          ctx.lineWidth = el.grosor * 2.2;
          ctx.beginPath();
          ctx.moveTo(el.p1.x, el.p1.y);
          ctx.lineTo(el.p2.x, el.p2.y);
          ctx.stroke();

          ctx.strokeStyle = `rgba(240, 249, 255, ${Math.min(1, alfa * 0.98)})`;
          ctx.lineWidth = Math.max(1.1, el.grosor * 0.78);
          ctx.beginPath();
          ctx.moveTo(el.p1.x, el.p1.y);
          ctx.lineTo(el.p2.x, el.p2.y);
          ctx.stroke();
        } else if (el.tipo === "curva") {
          ctx.strokeStyle = `rgba(56, 189, 248, ${alfa * 0.45})`;
          ctx.lineWidth = el.grosor * 2.0;
          ctx.beginPath();
          el.puntos.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          if (el.cerrar) ctx.closePath();
          ctx.stroke();

          ctx.strokeStyle = `rgba(224, 242, 254, ${Math.min(1, alfa * 0.96)})`;
          ctx.lineWidth = Math.max(1.0, el.grosor * 0.8);
          ctx.beginPath();
          el.puntos.forEach((pt, idx) => (idx === 0 ? ctx.moveTo(pt.x, pt.y) : ctx.lineTo(pt.x, pt.y)));
          if (el.cerrar) ctx.closePath();
          ctx.stroke();
        } else if (el.tipo === "nodo") {
          const rad = Math.max(1.5, el.radio * (el.p.escala / 100));
          if (el.relleno) {
            ctx.fillStyle = `rgba(224, 242, 254, ${Math.min(1, alfa * 0.92)})`;
            ctx.beginPath();
            ctx.arc(el.p.x, el.p.y, rad, 0, Math.PI * 2);
            ctx.fill();
          } else {
            ctx.strokeStyle = `rgba(240, 249, 255, ${Math.min(1, alfa * 0.98)})`;
            ctx.lineWidth = 1.5;
            ctx.beginPath();
            ctx.arc(el.p.x, el.p.y, rad, 0, Math.PI * 2);
            ctx.stroke();
          }
        }
      }

      ctx.shadowBlur = 4;
      for (let i = 0; i < particulas.length; i++) {
        const pt = particulas[i];
        pt.y += pt.velocidad * delta;
        if (pt.y > 1.55) pt.y = -1.48;
        const a = pt.angulo + t * 0.45;
        const pr = P(Math.cos(a) * pt.radio, pt.y, Math.sin(a) * pt.radio);
        const alfaP = 0.35 + 0.55 * Math.sin(((pt.y + 1.5) / 3.05) * Math.PI);
        ctx.fillStyle = `rgba(224, 242, 254, ${Math.max(0, alfaP)})`;
        ctx.beginPath();
        ctx.arc(pr.x, pr.y, pt.tamano, 0, Math.PI * 2);
        ctx.fill();
      }

      ctx.shadowBlur = 0;
      const scanY = ((t * 58) % (ALTO - 50)) + 25;
      const scanGrad = ctx.createLinearGradient(0, scanY - 10, 0, scanY + 10);
      scanGrad.addColorStop(0, "rgba(125, 211, 252, 0)");
      scanGrad.addColorStop(0.5, "rgba(224, 242, 254, 0.32)");
      scanGrad.addColorStop(1, "rgba(125, 211, 252, 0)");
      ctx.fillStyle = scanGrad;
      ctx.fillRect(34, scanY - 10, ANCHO - 68, 20);

      ctx.restore();
    }

    let ultimoTs = performance.now();
    function bucle(ahora) {
      const delta = Math.min(0.05, (ahora - ultimoTs) / 1000);
      ultimoTs = ahora;
      const vistaApp = document.getElementById("vista-app");
      if (!vistaApp || !vistaApp.classList.contains("hidden")) {
        dibujarEscena(delta);
      }
      requestAnimationFrame(bucle);
    }
    requestAnimationFrame(bucle);

    const stage = document.getElementById("btn-holograma");
    if (stage) {
      stage.addEventListener("mousemove", (e) => {
        const rect = stage.getBoundingClientRect();
        estado3D.mouseX = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
        estado3D.mouseY = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
      });
      stage.addEventListener("mouseleave", () => {
        estado3D.mouseX = 0;
        estado3D.mouseY = 0;
      });
    }

    window.HologramaAxis = {
      reaccionar() {
        estado3D.tiempoSaludo = 1.7;
        estado3D.pulsoColumna = 0.01;
        estado3D.tiempoHabla = 1.4;
      },
      hablar(segundos) {
        estado3D.tiempoHabla = segundos || 1.6;
        estado3D.pulsoColumna = 0.01;
      },
    };
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", iniciarHolograma);
  } else {
    iniciarHolograma();
  }
})();