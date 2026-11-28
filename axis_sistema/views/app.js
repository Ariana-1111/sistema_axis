const COSTO_DIAGNOSTICO_FIJO = 40.0;
const COSTO_POR_TERAPIA = 45.0;

const ESTADO = {
  token: sessionStorage.getItem("axis_token") || "",
  modoBusqueda: "nombre",
  codigoEnEdicion: null,
  fichasCache: [],
  fichasTodas: [],
  citasHoyCache: [],
  colaCuriosos: [],
  autollenadoIgnorado: "",
};

const CATALOGOS = {
  enfermedades: [
    "Artritis",
    "Artrosis",
    "Diabetes",
    "Gastritis",
    "Hígado graso",
    "Presión alta",
    "NA",
  ],
  dolores: [
    "Cabeza",
    "Cintura",
    "Codo",
    "Cuello",
    "Espalda",
    "Glúteo",
    "Hombro",
    "Pantorrilla",
    "Pierna",
    "Rodillas",
    "NA",
  ],
  diagnostico: [
    "Articulación movida",
    "Cadera trabada",
    "Cifosis",
    "Ciática",
    "Contractura espalda",
    "Dismetría de piernas",
    "Espolón calcáneo",
    "Escoliosis",
    "Hernia",
    "Irritación diafragmática",
    "Lordosis",
    "Lumbalgia",
    "Necrosis",
    "Osteofitos",
    "Sacroileítis",
    "Sínd. cauda equina",
    "Tendinitis",
    "Tortícolis",
    "NA",
  ],
};

const DATOS_CURIOSOS = [
  "¿Sabías que la columna vertebral humana tiene 33 vértebras y protege 31 pares de nervios espinales?",
  "¿Sabías que inclinar la cabeza 45 grados al mirar el celular ejerce casi 22 kg de presión sobre las vértebras cervicales?",
  "¿Sabías que los discos intervertebrales se hidratan mientras duermes y por eso mides hasta 1.5 cm más al despertar?",
  "¿Sabías que el sonido de un ajuste quiropráctico es gas liberado del líquido sinovial, no huesos chocando?",
  "¿Sabías que hacer pausas activas cada 50 minutos reduce drásticamente el riesgo de lumbalgia mecánica?",
  "¿Sabías que la columna vertebral soporta alrededor del 60 por ciento del peso total del cuerpo humano?",
  "¿Sabías que la palabra quiropraxia proviene del griego y significa literalmente hecho con las manos?",
  "¿Sabías que el cuello humano tiene exactamente 7 vértebras cervicales, el mismo número que una jirafa?",
  "¿Sabías que dormir boca abajo fuerza una rotación continua del cuello durante horas y sobrecarga la zona lumbar?",
  "¿Sabías que una mala postura al sentarse puede reducir tu capacidad pulmonar hasta en un 30 por ciento?",
  "¿Sabías que el nervio ciático es el nervio más largo y grueso del cuerpo humano, llegando desde la zona lumbar hasta el pie?",
  "¿Sabías que llevar la billetera en el bolsillo trasero al sentarse puede desnivelar la pelvis y comprimir el nervio ciático?",
  "¿Sabías que los discos intervertebrales no tienen vasos sanguíneos propios y se nutren gracias al movimiento de la columna?",
  "¿Sabías que caminar 20 minutos diarios lubrica las articulaciones vertebrales y fortalece los músculos estabilizadores?",
  "¿Sabías que la primera vértebra cervical se llama Atlas porque sostiene el peso del cráneo como el titán mitológico?",
  "¿Sabías que la segunda vértebra cervical se llama Axis, nombre que inspira la estabilidad y rotación del cuello?",
  "¿Sabías que el estrés crónico mantiene en tensión constante el trapecio superior, provocando cefaleas tensionales?",
  "¿Sabías que cargar una mochila pesada en un solo hombro favorece compensaciones musculares y desalineación dorsal?",
  "¿Sabías que el 80 por ciento de los adultos experimentará al menos un episodio de dolor lumbar a lo largo de su vida?",
  "¿Sabías que mantener la pantalla de la computadora a la altura de los ojos previene la rectificación cervical?",
  "¿Sabías que el sacro se forma al fusionarse 5 vértebras en la edad adulta para dar firmeza a la cadera?",
  "¿Sabías que beber suficiente agua ayuda a mantener elásticos los discos intervertebrales, compuestos mayormente por agua?",
  "¿Sabías que levantarte flexionando las rodillas en lugar de doblar la espalda reduce en más de la mitad la carga sobre L4 y L5?",
  "¿Sabías que la curvatura natural en forma de S de la columna actúa como un resorte que absorbe impactos al caminar y saltar?",
  "¿Sabías que el calzado desgastado de forma desigual puede ser una señal de dismetría de piernas o desalineación pélvica?",
];

const DIAS_SEMANA = ["Domingo", "Lunes", "Martes", "Miércoles", "Jueves", "Viernes", "Sábado"];
const MESES = [
  "enero", "febrero", "marzo", "abril", "mayo", "junio",
  "julio", "agosto", "septiembre", "octubre", "noviembre", "diciembre",
];

function escaparHTML(texto) {
  return String(texto ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function normalizarTexto(texto) {
  return String(texto ?? "")
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .trim()
    .toLowerCase();
}

function plural(cantidad, singular, pluralTxt) {
  return `${cantidad} ${cantidad === 1 ? singular : pluralTxt}`;
}

function obtenerNumeroTerapias(valor) {
  const num = parseInt(String(valor ?? "1"), 10);
  if (Number.isNaN(num) || num < 1) return 1;
  return Math.min(20, num);
}

function actualizarCalculoAutomatico() {
  const input = document.getElementById("f-terapias");
  const lbl = document.getElementById("lbl-calc-terapias");
  const valTer = document.getElementById("val-calc-terapias");
  const valTot = document.getElementById("val-calc-total");
  if (!input || !lbl || !valTer || !valTot) return;

  const n = parseInt(input.value, 10);
  if (Number.isNaN(n) || n < 1 || n > 20) {
    lbl.textContent = "Ingrese entre 1 y 20 terapias";
    valTer.textContent = "S/ 0.00";
    valTot.textContent = `S/ ${COSTO_DIAGNOSTICO_FIJO.toFixed(2)}`;
    return;
  }
  const subtotal = n * COSTO_POR_TERAPIA;
  const total = COSTO_DIAGNOSTICO_FIJO + subtotal;
  lbl.textContent = `${plural(n, "terapia", "terapias")} × S/ ${COSTO_POR_TERAPIA.toFixed(2)}`;
  valTer.textContent = `S/ ${subtotal.toFixed(2)}`;
  valTot.textContent = `S/ ${total.toFixed(2)}`;
}

function siguienteDatoCurioso() {
  if (!ESTADO.colaCuriosos.length) {
    ESTADO.colaCuriosos = [...DATOS_CURIOSOS];
    for (let i = ESTADO.colaCuriosos.length - 1; i > 0; i--) {
      const j = Math.floor(Math.random() * (i + 1));
      [ESTADO.colaCuriosos[i], ESTADO.colaCuriosos[j]] = [ESTADO.colaCuriosos[j], ESTADO.colaCuriosos[i]];
    }
  }
  return ESTADO.colaCuriosos.pop();
}

function obtenerFechaLocalIso() {
  const ahora = new Date();
  const anio = ahora.getFullYear();
  const mes = String(ahora.getMonth() + 1).padStart(2, "0");
  const dia = String(ahora.getDate()).padStart(2, "0");
  return `${anio}-${mes}-${dia}`;
}

function formatearHora12(hora24) {
  const partes = String(hora24 || "09:00").split(":");
  let h = parseInt(partes[0], 10);
  if (Number.isNaN(h)) h = 9;
  const m = partes[1] || "00";
  const sufijo = h >= 12 ? "p. m." : "a. m.";
  h = h % 12 || 12;
  return `${h}:${m} ${sufijo}`;
}

function etiquetaDiaRelativo(fechaIso) {
  const hoy = new Date();
  hoy.setHours(0, 0, 0, 0);
  const [anio, mes, dia] = fechaIso.split("-").map(Number);
  const fecha = new Date(anio, mes - 1, dia);
  const diffDias = Math.round((fecha - hoy) / 86400000);
  const nombreDia = DIAS_SEMANA[fecha.getDay()];

  if (diffDias === 0) return { texto: `Hoy ${nombreDia}`, clase: "hoy" };
  if (diffDias === 1) return { texto: `Mañana ${nombreDia}`, clase: "manana" };
  if (diffDias > 1 && diffDias <= 6) {
    return { texto: `${nombreDia} ${dia}/${String(mes).padStart(2, "0")}`, clase: "" };
  }
  return {
    texto: `${nombreDia} ${String(dia).padStart(2, "0")}/${String(mes).padStart(2, "0")}/${anio}`,
    clase: "",
  };
}

async function apiFetch(url, opciones = {}) {
  const headers = { "Content-Type": "application/json", ...(opciones.headers || {}) };
  if (ESTADO.token) headers["X-Axis-Token"] = ESTADO.token;
  const respuesta = await fetch(url, { ...opciones, headers });
  const datos = await respuesta.json().catch(() => ({}));
  if (respuesta.status === 401 && url !== "/api/login") {
    cerrarSesionLocal();
    throw new Error("Sesión expirada.");
  }
  if (!respuesta.ok) {
    throw new Error(datos.error || "Error al procesar la solicitud.");
  }
  return datos;
}

async function sincronizarFichasParaCitas() {
  try {
    const data = await apiFetch("/api/fichas?orden=recientes");
    ESTADO.fichasTodas = data.fichas || [];
  } catch (_) {}
}

function ocultarAutollenarCita() {
  const box = document.getElementById("cita-autollenar-box");
  if (!box) return;
  box.classList.add("hidden");
  box.innerHTML = "";
}

function construirMotivoSugerido(diagnostico) {
  const limpio = String(diagnostico || "")
    .replace(/[<>]/g, "")
    .trim();
  if (!limpio || limpio.toUpperCase() === "NA") {
    return "Sesión quiropráctica";
  }
  const primeros = limpio
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean)
    .slice(0, 2)
    .join(", ");
  const texto = `Control: ${primeros}`;
  return texto.length > 140 ? `${texto.slice(0, 137)}...` : texto;
}

function aplicarAutollenadoCita(codigo) {
  const ficha = ESTADO.fichasTodas.find((f) => f.codigo === codigo);
  if (!ficha) return;

  document.getElementById("cita-paciente").value = ficha.nombre;
  document.getElementById("cita-dni").value = ficha.dni;
  document.getElementById("cita-telefono").value = ficha.telefono;

  const motivoEl = document.getElementById("cita-motivo");
  if (motivoEl && !motivoEl.value.trim()) {
    motivoEl.value = construirMotivoSugerido(ficha.diagnostico);
  }

  ESTADO.autollenadoIgnorado = `${normalizarTexto(ficha.nombre)}|${ficha.dni}`;
  ocultarAutollenarCita();

  const fechaEl = document.getElementById("cita-fecha");
  if (fechaEl) fechaEl.focus();

  actualizarBurbujaHolograma(
    "AUTOLLENADO",
    `Datos de ${ficha.nombre} completados desde la ficha ${ficha.codigo}. Solo elige fecha y hora.`
  );
}

function evaluarAutollenadoCita(campoOrigen) {
  const nombreVal = document.getElementById("cita-paciente").value.trim();
  const dniVal = document.getElementById("cita-dni").value.trim();
  const box = document.getElementById("cita-autollenar-box");
  if (!box || !ESTADO.fichasTodas.length) {
    ocultarAutollenarCita();
    return;
  }

  const claveActual = `${normalizarTexto(nombreVal)}|${dniVal}`;
  if (ESTADO.autollenadoIgnorado && ESTADO.autollenadoIgnorado === claveActual) {
    ocultarAutollenarCita();
    return;
  }

  let coincidencias = [];
  if (campoOrigen === "dni" && dniVal.length >= 3) {
    coincidencias = ESTADO.fichasTodas.filter((f) => f.dni.startsWith(dniVal) || f.dni.includes(dniVal));
  } else if (campoOrigen === "nombre" && nombreVal.length >= 2) {
    const q = normalizarTexto(nombreVal);
    coincidencias = ESTADO.fichasTodas.filter((f) => normalizarTexto(f.nombre).includes(q));
  } else if (dniVal.length >= 3) {
    coincidencias = ESTADO.fichasTodas.filter((f) => f.dni.startsWith(dniVal) || f.dni.includes(dniVal));
  } else if (nombreVal.length >= 2) {
    const q = normalizarTexto(nombreVal);
    coincidencias = ESTADO.fichasTodas.filter((f) => normalizarTexto(f.nombre).includes(q));
  }

  // Evitar duplicados por DNI conservando la ficha más reciente
  const unicas = [];
  const dnisVistos = new Set();
  for (const f of coincidencias) {
    if (!dnisVistos.has(f.dni)) {
      dnisVistos.add(f.dni);
      unicas.push(f);
    }
  }

  if (!unicas.length) {
    ocultarAutollenarCita();
    return;
  }

  // Si ya coinciden exactamente nombre, DNI y teléfono con el único candidato, no volver a preguntar
  if (unicas.length === 1) {
    const f = unicas[0];
    const telActual = document.getElementById("cita-telefono").value.trim();
    if (
      normalizarTexto(nombreVal) === normalizarTexto(f.nombre) &&
      dniVal === f.dni &&
      telActual === f.telefono
    ) {
      ocultarAutollenarCita();
      return;
    }

    box.innerHTML = `
      <div class="autofill-text">
        Se encontró la ficha de <strong>${escaparHTML(f.nombre)}</strong> · DNI ${escaparHTML(f.dni)} · Tel. ${escaparHTML(f.telefono)}. ¿Deseas autollenar los demás datos?
      </div>
      <div class="autofill-actions">
        <button type="button" class="flat-action flat-action-accent" data-autofill-codigo="${escaparHTML(f.codigo)}">Sí, autollenar</button>
        <button type="button" class="flat-action" data-autofill-ignorar="1">No, gracias</button>
      </div>
    `;
    box.classList.remove("hidden");
    return;
  }

  const botones = unicas
    .slice(0, 4)
    .map(
      (f) => `
      <button type="button" class="flat-action flat-action-accent" data-autofill-codigo="${escaparHTML(f.codigo)}">
        ${escaparHTML(f.nombre)} · DNI ${escaparHTML(f.dni)}
      </button>`
    )
    .join("");

  box.innerHTML = `
    <div class="autofill-text">
      Se encontraron ${unicas.length} pacientes registrados. Selecciona uno para autollenar sus datos:
    </div>
    <div class="autofill-actions">
      ${botones}
      <button type="button" class="flat-action" data-autofill-ignorar="1">Ignorar</button>
    </div>
  `;
  box.classList.remove("hidden");
}

function renderizarCatalogos() {
  const construir = (idContenedor, lista, nombreGrupo, idExtra) => {
    const cont = document.getElementById(idContenedor);
    if (!cont) return;
    cont.innerHTML = lista
      .map(
        (item) => `
      <label class="check-chip">
        <input type="checkbox" name="${nombreGrupo}" value="${escaparHTML(item)}" />
        <span>${escaparHTML(item)}</span>
      </label>`
      )
      .join("");

    cont.addEventListener("change", (e) => {
      if (e.target.type !== "checkbox") return;
      const todos = Array.from(cont.querySelectorAll(`input[name="${nombreGrupo}"]`));
      if (e.target.value === "NA" && e.target.checked) {
        todos.forEach((chk) => {
          if (chk.value !== "NA") chk.checked = false;
        });
        const extra = document.getElementById(idExtra);
        if (extra) extra.value = "";
      } else if (e.target.value !== "NA" && e.target.checked) {
        const na = todos.find((chk) => chk.value === "NA");
        if (na) na.checked = false;
      }
    });
  };

  construir("cat-enfermedades", CATALOGOS.enfermedades, "enfermedades", "f-enfermedades-extra");
  construir("cat-dolores", CATALOGOS.dolores, "dolores", "f-dolores-extra");
  construir("cat-diagnostico", CATALOGOS.diagnostico, "diagnostico", "f-diagnostico-extra");
}

function leerGrupoCatalogo(nombreGrupo, idExtra) {
  const marcados = Array.from(document.querySelectorAll(`input[name="${nombreGrupo}"]:checked`)).map(
    (el) => el.value
  );
  const extraEl = document.getElementById(idExtra);
  const extra = extraEl ? extraEl.value.trim() : "";
  if (extra) {
    const sinNA = marcados.filter((m) => m !== "NA");
    sinNA.push(extra);
    return sinNA.join(", ");
  }
  return marcados.join(", ");
}

function marcarGrupoCatalogo(nombreGrupo, idExtra, textoGuardado) {
  const partes = String(textoGuardado || "")
    .split(",")
    .map((p) => p.trim())
    .filter(Boolean);
  const checkboxes = Array.from(document.querySelectorAll(`input[name="${nombreGrupo}"]`));
  const valoresCatalogo = new Set(checkboxes.map((c) => c.value.toLowerCase()));
  checkboxes.forEach((c) => {
    c.checked = partes.some((p) => p.toLowerCase() === c.value.toLowerCase());
  });
  const extras = partes.filter((p) => !valoresCatalogo.has(p.toLowerCase()));
  const extraEl = document.getElementById(idExtra);
  if (extraEl) extraEl.value = extras.join(", ");
}

function actualizarBurbujaHolograma(etiqueta, mensaje) {
  const burbuja = document.getElementById("holo-bubble");
  const tagEl = document.getElementById("holo-tag");
  const textoEl = document.getElementById("holo-texto");
  if (tagEl) tagEl.textContent = etiqueta;
  if (textoEl) textoEl.textContent = mensaje;
  if (burbuja) {
    burbuja.classList.remove("bubble-pop");
    void burbuja.offsetWidth;
    burbuja.classList.add("bubble-pop");
  }
  if (window.HologramaAxis) {
    window.HologramaAxis.hablar(1.7);
  }
}

function mostrarApp() {
  document.getElementById("vista-login").classList.add("hidden");
  document.getElementById("vista-app").classList.remove("hidden");
  sincronizarFichasParaCitas();
  navegarA("principal");
}

function cerrarSesionLocal() {
  ESTADO.token = "";
  ESTADO.fichasTodas = [];
  sessionStorage.removeItem("axis_token");
  document.getElementById("vista-app").classList.add("hidden");
  document.getElementById("vista-login").classList.remove("hidden");
  document.getElementById("form-login").reset();
  document.getElementById("login-error").textContent = "";
}

function navegarA(seccion) {
  document.querySelectorAll(".nav-link[data-seccion]").forEach((btn) => {
    btn.classList.toggle("active", btn.dataset.seccion === seccion);
  });
  document.querySelectorAll(".panel-view").forEach((sec) => sec.classList.add("hidden"));
  const destino = document.getElementById(`sec-${seccion}`);
  if (destino) destino.classList.remove("hidden");

  if (seccion === "principal") cargarPrincipal();
  if (seccion === "citas") cargarCitas();
  if (seccion === "buscar" && ESTADO.modoBusqueda === "historial") {
    cargarHistorialFichas("recientes");
  }
  if (seccion === "certificados") cargarCertificados();
  if (seccion === "ingresos") cargarIngresos();
}

async function cargarPrincipal() {
  try {
    const data = await apiFetch("/api/resumen");
    ESTADO.citasHoyCache = data.citas_hoy || [];
    const cont = document.getElementById("lista-citas-hoy");
    if (!ESTADO.citasHoyCache.length) {
      cont.innerHTML = '<p class="empty-note">No hay citas programadas para hoy.</p>';
    } else {
      cont.innerHTML = ESTADO.citasHoyCache
        .map(
          (c) => `
        <div class="cita-item ${c.estado === "Atendida" ? "atendida" : ""}">
          <div>
            <strong>${escaparHTML(c.paciente)}</strong>
            <span class="cita-hora">${formatearHora12(c.hora)}</span>
            <span class="cita-meta">${escaparHTML(c.motivo)} · Estado: ${escaparHTML(c.estado)}</span>
          </div>
          <button class="flat-action" onclick="alternarEstadoCita(${c.id}, '${c.estado === "Atendida" ? "Pendiente" : "Atendida"}')">
            ${c.estado === "Atendida" ? "Reabrir" : "Atendida"}
          </button>
        </div>`
        )
        .join("");
    }
    const horaActual = new Date().getHours();
    const saludo = horaActual < 12 ? "Buenos días" : horaActual < 19 ? "Buenas tardes" : "Buenas noches";
    const pendientesHoy = ESTADO.citasHoyCache.filter((c) => c.estado === "Pendiente").length;
    const textoCitas = pendientesHoy === 0
      ? "No tienes citas pendientes hoy."
      : `Tienes ${plural(pendientesHoy, "cita pendiente", "citas pendientes")} hoy.`;
    actualizarBurbujaHolograma("RESUMEN DE HOY", `${saludo}, Dr. César. ${textoCitas}`);
  } catch (err) {
    actualizarBurbujaHolograma("AVISO", err.message);
  }
}

async function cargarCitas() {
  sincronizarFichasParaCitas();
  try {
    const data = await apiFetch("/api/citas");
    const cont = document.getElementById("contenedor-citas-agrupadas");
    const hoyIso = obtenerFechaLocalIso();
    const citas = (data.citas || []).filter((c) => c.fecha >= hoyIso);
    if (!citas.length) {
      cont.innerHTML = '<div class="glass-card"><p class="empty-note">No existen citas futuras programadas.</p></div>';
      return;
    }

    const grupos = {};
    citas.forEach((c) => {
      if (!grupos[c.fecha]) grupos[c.fecha] = [];
      grupos[c.fecha].push(c);
    });

    cont.innerHTML = Object.keys(grupos)
      .map((fecha) => {
        const etq = etiquetaDiaRelativo(fecha);
        const filas = grupos[fecha]
          .map(
            (c) => `
          <div class="cita-item ${c.estado === "Atendida" ? "atendida" : ""}">
            <div>
              <strong>${escaparHTML(c.paciente)}</strong>
              <span class="cita-hora">${formatearHora12(c.hora)}</span>
              <span class="cita-meta">${escaparHTML(c.motivo)} · Tel: ${escaparHTML(c.telefono)} · ${escaparHTML(c.estado)}</span>
            </div>
            <div class="ficha-actions">
              <button class="flat-action" onclick="alternarEstadoCita(${c.id}, '${c.estado === "Atendida" ? "Pendiente" : "Atendida"}')">
                ${c.estado === "Atendida" ? "Pendiente" : "Atendida"}
              </button>
              <button class="flat-danger" onclick="eliminarCita(${c.id})">Eliminar</button>
            </div>
          </div>`
          )
          .join("");
        return `<div class="glass-card"><span class="cita-grupo-titulo ${etq.clase}">${escaparHTML(etq.texto)}</span><div class="citas-list">${filas}</div></div>`;
      })
      .join("");
  } catch (err) {
    document.getElementById("contenedor-citas-agrupadas").innerHTML = `<p class="msg-error">${escaparHTML(err.message)}</p>`;
  }
}

window.alternarEstadoCita = async function (id, nuevoEstado) {
  try {
    await apiFetch(`/api/citas/${id}`, {
      method: "PUT",
      body: JSON.stringify({ estado: nuevoEstado }),
    });
    cargarPrincipal();
    cargarCitas();
  } catch (err) {
    actualizarBurbujaHolograma("ERROR", err.message);
  }
};

window.eliminarCita = async function (id) {
  if (!confirm("¿Desea eliminar esta cita programada?")) return;
  try {
    await apiFetch(`/api/citas/${id}`, { method: "DELETE" });
    cargarPrincipal();
    cargarCitas();
  } catch (err) {
    actualizarBurbujaHolograma("ERROR", err.message);
  }
};

function limpiarFormularioFicha() {
  document.getElementById("form-ficha").reset();
  document.getElementById("f-terapias").value = 1;
  actualizarCalculoAutomatico();
  ESTADO.codigoEnEdicion = null;
  document.getElementById("titulo-registrar").textContent = "VAMOS A REGISTRAR";
  document.getElementById("btn-guardar-ficha").textContent = "Guardar Ficha Clínica";
  const badge = document.getElementById("badge-codigo-edicion");
  badge.classList.add("hidden");
  badge.textContent = "";
  const msg = document.getElementById("ficha-msg");
  msg.textContent = "";
  msg.className = "msg-feedback";
}

function renderizarTarjetasFichas(fichas) {
  ESTADO.fichasCache = fichas;
  const cont = document.getElementById("resultados-fichas");
  if (!fichas.length) {
    cont.innerHTML = '<div class="glass-card"><p class="empty-note">No se encontraron fichas clínicas.</p></div>';
    return;
  }
  cont.innerHTML = fichas
    .map((f) => {
      const nTerapias = obtenerNumeroTerapias(f.terapias);
      const subTerapias = nTerapias * COSTO_POR_TERAPIA;
      return `
    <article class="ficha-card">
      <div class="ficha-card-head">
        <div>
          <span class="ficha-code">${escaparHTML(f.codigo)}</span>
          <strong style="margin-left:8px">${escaparHTML(f.nombre)}</strong>
        </div>
        <span class="ficha-cost">S/ ${Number(f.costo).toFixed(2)}</span>
      </div>
      <div class="ficha-details">
        <div><strong>DNI:</strong> ${escaparHTML(f.dni)}</div>
        <div><strong>Edad:</strong> ${f.edad} años</div>
        <div><strong>Teléfono:</strong> ${escaparHTML(f.telefono)}</div>
        <div><strong>Peso y talla:</strong> ${f.peso} kg · ${f.talla} m</div>
        <div><strong>Fecha:</strong> ${escaparHTML(f.fecha_registro)}</div>
        <div><strong>Terapias:</strong> ${plural(nTerapias, "sesión", "sesiones")} · S/ ${subTerapias.toFixed(2)} + Diag. S/ ${COSTO_DIAGNOSTICO_FIJO.toFixed(2)}</div>
        <div><strong>Enfermedades:</strong> ${escaparHTML(f.enfermedades)}</div>
        <div><strong>Zonas de dolor:</strong> ${escaparHTML(f.dolores)}</div>
        <div style="grid-column: 1 / -1;"><strong>Diagnóstico:</strong> ${escaparHTML(f.diagnostico)}</div>
      </div>
      <div style="font-size:0.84rem; margin-bottom:12px;"><strong>Observaciones:</strong> ${escaparHTML(f.observaciones)}</div>
      <div class="ficha-actions">
        <button class="flat-action flat-action-accent" onclick="abrirBoleta('${escaparHTML(f.codigo)}')">Generar Boleta</button>
        <button class="flat-action" onclick="abrirCertificadoPaciente('${escaparHTML(f.codigo)}')">Certificado PDF</button>
        <button class="flat-action" onclick="editarFicha('${escaparHTML(f.codigo)}')">Editar</button>
        <button class="flat-danger" onclick="eliminarFicha('${escaparHTML(f.codigo)}')">Eliminar</button>
      </div>
    </article>`;
    })
    .join("");
}

async function cargarHistorialFichas(orden = "recientes") {
  document.querySelectorAll("[data-orden]").forEach((b) => {
    b.classList.toggle("active", b.dataset.orden === orden);
  });
  const btnCosto = document.getElementById("btn-orden-costo");
  if (btnCosto) {
    btnCosto.classList.toggle("active", orden === "costo_desc" || orden === "costo_asc");
  }
  try {
    const data = await apiFetch(`/api/fichas?orden=${orden}`);
    if (orden === "recientes") ESTADO.fichasTodas = data.fichas || [];
    renderizarTarjetasFichas(data.fichas || []);
  } catch (err) {
    document.getElementById("busqueda-error").textContent = err.message;
  }
}

window.editarFicha = function (codigo) {
  const f = ESTADO.fichasCache.find((x) => x.codigo === codigo);
  if (!f) return;
  ESTADO.codigoEnEdicion = f.codigo;
  document.getElementById("titulo-registrar").textContent = "EDITAR FICHA CLÍNICA";
  document.getElementById("btn-guardar-ficha").textContent = "Guardar Cambios";
  const badge = document.getElementById("badge-codigo-edicion");
  badge.textContent = `Editando ${f.codigo}`;
  badge.classList.remove("hidden");

  document.getElementById("f-nombre").value = f.nombre;
  document.getElementById("f-dni").value = f.dni;
  document.getElementById("f-edad").value = f.edad;
  document.getElementById("f-telefono").value = f.telefono;
  document.getElementById("f-peso").value = f.peso;
  document.getElementById("f-talla").value = f.talla;
  document.getElementById("f-terapias").value = obtenerNumeroTerapias(f.terapias);
  document.getElementById("f-observaciones").value = f.observaciones;

  marcarGrupoCatalogo("enfermedades", "f-enfermedades-extra", f.enfermedades);
  marcarGrupoCatalogo("dolores", "f-dolores-extra", f.dolores);
  marcarGrupoCatalogo("diagnostico", "f-diagnostico-extra", f.diagnostico);
  actualizarCalculoAutomatico();

  document.getElementById("ficha-msg").textContent = "";
  navegarA("registrar");
};

window.eliminarFicha = async function (codigo) {
  if (!confirm(`¿Seguro que desea eliminar permanentemente la ficha ${codigo}?`)) return;
  try {
    await apiFetch(`/api/fichas/${codigo}`, { method: "DELETE" });
    ESTADO.fichasTodas = ESTADO.fichasTodas.filter((f) => f.codigo !== codigo);
    if (ESTADO.modoBusqueda === "historial") {
      cargarHistorialFichas("recientes");
    } else {
      ESTADO.fichasCache = ESTADO.fichasCache.filter((f) => f.codigo !== codigo);
      renderizarTarjetasFichas(ESTADO.fichasCache);
    }
    actualizarBurbujaHolograma("FICHA ELIMINADA", `La ficha ${codigo} fue retirada del historial.`);
  } catch (err) {
    actualizarBurbujaHolograma("ERROR", err.message);
  }
};

window.abrirBoleta = function (codigo) {
  const f = ESTADO.fichasCache.find((x) => x.codigo === codigo);
  if (!f) return;
  const hoy = new Date().toLocaleDateString("es-PE");
  const nTerapias = obtenerNumeroTerapias(f.terapias);
  const subTerapias = nTerapias * COSTO_POR_TERAPIA;

  document.getElementById("modal-doc-titulo").textContent = `Boleta de Atención · ${f.codigo}`;
  document.getElementById("modal-doc-contenido").innerHTML = `
    <div class="doc-paper">
      <div class="doc-header">
        <div>
          <h2>CENTRO QUIROPRÁCTICO AXIS</h2>
          <p>Av. Nuevo Cajamarca · Cajamarca, Perú</p>
          <p><strong>BOLETA DE ATENCIÓN CLÍNICA</strong></p>
        </div>
        <img src="/assets/logo.jpeg" alt="Axis" onerror="this.style.display='none'" />
      </div>
      <div class="doc-line"><strong>Código de Ficha:</strong> ${escaparHTML(f.codigo)} &nbsp;|&nbsp; <strong>Fecha:</strong> ${hoy}</div>
      <div class="doc-line"><strong>Paciente:</strong> ${escaparHTML(f.nombre)} &nbsp;|&nbsp; <strong>DNI:</strong> ${escaparHTML(f.dni)}</div>
      <div class="doc-line"><strong>Edad:</strong> ${f.edad} años &nbsp;|&nbsp; <strong>Teléfono:</strong> ${escaparHTML(f.telefono)}</div>
      <hr style="margin:14px 0; border:none; border-top:1px solid #cbd5e1;" />
      <div class="doc-line"><strong>Diagnóstico:</strong> ${escaparHTML(f.diagnostico)}</div>
      <div class="doc-line"><strong>Diagnóstico clínico fijo:</strong> S/ ${COSTO_DIAGNOSTICO_FIJO.toFixed(2)}</div>
      <div class="doc-line"><strong>Terapias indicadas:</strong> ${plural(nTerapias, "terapia", "terapias")} × S/ ${COSTO_POR_TERAPIA.toFixed(2)} = S/ ${subTerapias.toFixed(2)}</div>
      <div class="doc-line"><strong>Observaciones:</strong> ${escaparHTML(f.observaciones)}</div>
      <div style="margin-top:20px; padding:12px; background:#e0f2fe; text-align:right; font-size:1.15rem;">
        <strong>TOTAL PAGADO: S/ ${Number(f.costo).toFixed(2)}</strong>
      </div>
      <div class="doc-signature">
        <hr />
        <strong>Dr. César Luis Cholan Muñoz</strong><br />
        <span>Quiropráctico · Centro Quiropráctico Axis</span>
      </div>
    </div>`;

  const textoWa = encodeURIComponent(
    `Hola ${f.nombre}, adjuntamos su Boleta de Atención del Centro Quiropráctico Axis. Ficha ${f.codigo}, Total S/ ${Number(f.costo).toFixed(2)}.`
  );
  const waBtn = document.getElementById("btn-whatsapp-doc");
  waBtn.classList.remove("hidden");
  waBtn.href = `https://wa.me/51${f.telefono}?text=${textoWa}`;
  document.getElementById("modal-documento").classList.remove("hidden");
};

function abrirPlantillaCertificadoEditable() {
  const ahora = new Date();
  const fechaTexto = `Cajamarca - Perú, ${ahora.getDate()} de ${MESES[ahora.getMonth()]} de ${ahora.getFullYear()}`;
  document.getElementById("modal-doc-titulo").textContent = "Plantilla Editable · Certificado Quiropráctico";
  document.getElementById("modal-doc-contenido").innerHTML = `
    <div class="doc-paper">
      <div class="doc-header">
        <div>
          <h2>CERTIFICADO QUIROPRÁCTICO</h2>
          <p><strong>AXIS</strong></p>
        </div>
        <img src="/assets/logo.jpeg" alt="Axis" onerror="this.style.display='none'" />
      </div>
      <div class="doc-line"><strong>Nombre:</strong> <input class="doc-input" type="text" placeholder="Nombre del paciente" /></div>
      <div class="doc-line"><strong>DNI:</strong> <input class="doc-input" style="width:28%" type="text" maxlength="8" /> &nbsp;<strong>Edad:</strong> <input class="doc-input" style="width:20%" type="text" /></div>
      <div class="doc-line"><strong>Peso:</strong> <input class="doc-input" style="width:28%" type="text" /> &nbsp;<strong>Talla:</strong> <input class="doc-input" style="width:20%" type="text" /></div>
      <div class="doc-line"><strong>Teléfono:</strong> <input class="doc-input" type="text" maxlength="9" /></div>
      <hr style="margin:14px 0; border:none; border-top:1px solid #cbd5e1;" />
      <div class="doc-line"><strong>Evaluación Clínica y Diagnóstico:</strong><textarea class="doc-textarea" placeholder="Escriba la evaluación clínica y el diagnóstico..."></textarea></div>
      <div class="doc-line"><strong>Tratamiento y Recomendaciones:</strong><textarea class="doc-textarea" placeholder="Escriba el tratamiento y recomendaciones..."></textarea></div>
      <div class="doc-line" style="margin-top:16px;"><strong>Lugar y fecha:</strong> <input class="doc-input" type="text" value="${fechaTexto}" /></div>
      <div class="doc-signature">
        <hr />
        <strong>Dr. César Luis Cholan Muñoz</strong><br />
        <span>Quiropráctico</span>
      </div>
    </div>`;

  document.getElementById("btn-whatsapp-doc").classList.add("hidden");
  document.getElementById("modal-documento").classList.remove("hidden");

  apiFetch("/api/certificados/registrar", {
    method: "POST",
    body: JSON.stringify({ tipo: "PLANTILLA_EDITABLE", detalle: "Edición de plantilla de certificado" }),
  })
    .then((res) => actualizarContadorCertificados(res.total_semana))
    .catch(() => {});
}

window.abrirCertificadoPaciente = async function (codigo) {
  let f = ESTADO.fichasCache.find((x) => x.codigo === codigo);
  if (!f) {
    const data = await apiFetch("/api/fichas?orden=recientes");
    ESTADO.fichasCache = data.fichas || [];
    f = ESTADO.fichasCache.find((x) => x.codigo === codigo);
  }
  if (!f) return;

  const ahora = new Date();
  const nTerapias = obtenerNumeroTerapias(f.terapias);
  const fechaTexto = `Cajamarca - Perú, ${ahora.getDate()} de ${MESES[ahora.getMonth()]} de ${ahora.getFullYear()}`;
  document.getElementById("modal-doc-titulo").textContent = `Certificado Quiropráctico · ${f.nombre}`;
  document.getElementById("modal-doc-contenido").innerHTML = `
    <div class="doc-paper">
      <div class="doc-header">
        <div>
          <h2>CERTIFICADO QUIROPRÁCTICO</h2>
          <p><strong>AXIS</strong></p>
        </div>
        <img src="/assets/logo.jpeg" alt="Axis" onerror="this.style.display='none'" />
      </div>
      <div class="doc-line"><strong>Nombre:</strong> ${escaparHTML(f.nombre)}</div>
      <div class="doc-line"><strong>DNI:</strong> ${escaparHTML(f.dni)} &nbsp;|&nbsp; <strong>Edad:</strong> ${f.edad} años</div>
      <div class="doc-line"><strong>Peso:</strong> ${f.peso} kg &nbsp;|&nbsp; <strong>Talla:</strong> ${f.talla} m</div>
      <div class="doc-line"><strong>Teléfono:</strong> ${escaparHTML(f.telefono)}</div>
      <hr style="margin:14px 0; border:none; border-top:1px solid #cbd5e1;" />
      <div class="doc-line"><strong>Evaluación Clínica y Diagnóstico:</strong><br />${escaparHTML(f.diagnostico)}. Zonas de dolor: ${escaparHTML(f.dolores)}. Antecedentes: ${escaparHTML(f.enfermedades)}.</div>
      <div class="doc-line"><strong>Tratamiento y Recomendaciones:</strong><br />Plan de ${plural(nTerapias, "terapia quiropráctica", "terapias quiroprácticas")}. ${escaparHTML(f.observaciones)}</div>
      <div class="doc-line" style="margin-top:20px;"><strong>Lugar y fecha:</strong> ${fechaTexto}</div>
      <div class="doc-signature">
        <hr />
        <strong>Dr. César Luis Cholan Muñoz</strong><br />
        <span>Quiropráctico</span>
      </div>
    </div>`;

  const textoWa = encodeURIComponent(
    `Hola ${f.nombre}, adjuntamos su Certificado Quiropráctico emitido por el Centro Quiropráctico Axis. Código ${f.codigo}.`
  );
  const waBtn = document.getElementById("btn-whatsapp-doc");
  waBtn.classList.remove("hidden");
  waBtn.href = `https://wa.me/51${f.telefono}?text=${textoWa}`;
  document.getElementById("modal-documento").classList.remove("hidden");

  try {
    const res = await apiFetch("/api/certificados/registrar", {
      method: "POST",
      body: JSON.stringify({ tipo: "CERTIFICADO_PACIENTE", detalle: `${f.codigo} - ${f.nombre}` }),
    });
    actualizarContadorCertificados(res.total_semana);
  } catch (_) {}
};

function actualizarContadorCertificados(total) {
  document.getElementById("cert-contador-semana").textContent = total;
  document.getElementById("cert-contador-texto").textContent = total === 1 ? "certificado" : "certificados";
}

async function cargarCertificados() {
  try {
    const [certData, fichasData] = await Promise.all([
      apiFetch("/api/certificados"),
      apiFetch("/api/fichas?orden=recientes"),
    ]);
    ESTADO.fichasCache = fichasData.fichas || [];
    ESTADO.fichasTodas = fichasData.fichas || [];
    actualizarContadorCertificados(certData.total_semana);

    const select = document.getElementById("select-paciente-cert");
    if (!ESTADO.fichasCache.length) {
      select.innerHTML = '<option value="">No hay fichas registradas</option>';
    } else {
      select.innerHTML = ESTADO.fichasCache
        .map(
          (f) =>
            `<option value="${escaparHTML(f.codigo)}">${escaparHTML(f.codigo)} · ${escaparHTML(f.nombre)} · DNI ${escaparHTML(f.dni)}</option>`
        )
        .join("");
    }

    const logCont = document.getElementById("lista-log-certificados");
    if (!certData.recientes.length) {
      logCont.innerHTML = "<p>Aún no se registran aperturas ni emisiones de certificados.</p>";
    } else {
      logCont.innerHTML = certData.recientes
        .map((r) => `<div>• <strong>${escaparHTML(r.fecha_hora)}</strong> · ${escaparHTML(r.detalle)}</div>`)
        .join("");
    }
  } catch (err) {
    actualizarBurbujaHolograma("ERROR", err.message);
  }
}

async function cargarIngresos() {
  try {
    const data = await apiFetch("/api/ingresos");
    const [anio, mesNum] = data.mes_actual.split("-").map(Number);
    document.getElementById("lbl-mes-actual").textContent = `${MESES[mesNum - 1].toUpperCase()} ${anio}`;
    document.getElementById("kpi-ingresos-mes").textContent = `S/ ${Number(data.ingresos_mes).toFixed(2)}`;
    document.getElementById("kpi-fichas-mes").textContent = `${plural(data.cantidad_mes, "ficha registrada", "fichas registradas")} este mes`;
    document.getElementById("kpi-ingresos-total").textContent = `S/ ${Number(data.ingresos_total).toFixed(2)}`;
    document.getElementById("kpi-verificacion-rec").textContent = `${plural(data.cantidad_total, "ficha acumulada", "fichas acumuladas")} en total`;
    document.getElementById("kpi-total-registros").textContent = plural(data.cantidad_total, "registro", "registros");

    const tbody = document.getElementById("tabla-ingresos-body");
    if (!data.historial.length) {
      tbody.innerHTML = '<tr><td colspan="5">No hay ingresos registrados.</td></tr>';
    } else {
      tbody.innerHTML = data.historial
        .map((f) => {
          const nTerapias = obtenerNumeroTerapias(f.terapias);
          return `
        <tr>
          <td><strong>${escaparHTML(f.codigo)}</strong></td>
          <td>${escaparHTML(f.fecha_registro)}</td>
          <td>${escaparHTML(f.nombre)}</td>
          <td>${plural(nTerapias, "terapia", "terapias")}</td>
          <td><strong>S/ ${Number(f.costo).toFixed(2)}</strong></td>
        </tr>`;
        })
        .join("");
    }
  } catch (err) {
    actualizarBurbujaHolograma("ERROR", err.message);
  }
}

async function accionHolograma(tipo) {
  if (tipo === "curioso") {
    actualizarBurbujaHolograma("DATO CURIOSO", siguienteDatoCurioso());
    return;
  }
  if (tipo === "citas") {
    try {
      const data = await apiFetch("/api/resumen");
      const pendientes = (data.citas_hoy || []).filter((c) => c.estado === "Pendiente");
      if (!pendientes.length) {
        actualizarBurbujaHolograma("CITAS DE HOY", "No tienes citas pendientes por el resto del día.");
      } else {
        const prox = pendientes[0];
        actualizarBurbujaHolograma(
          "PRÓXIMA CITA",
          `Siguiente atención: ${prox.paciente} a las ${formatearHora12(prox.hora)}, motivo: ${prox.motivo}. Quedan ${plural(pendientes.length, "cita", "citas")} hoy.`
        );
      }
    } catch (err) {
      actualizarBurbujaHolograma("ERROR", err.message);
    }
    return;
  }
  if (tipo === "clima") {
    actualizarBurbujaHolograma("CLIMA CAJAMARCA", "Consultando clima actual...");
    try {
      const c = await apiFetch("/api/clima");
      actualizarBurbujaHolograma(
        "CLIMA CAJAMARCA",
        `${c.temperatura} °C · ${c.descripcion}. Viento: ${c.viento} km/h.`
      );
    } catch (_) {
      actualizarBurbujaHolograma("CLIMA CAJAMARCA", "16.5 °C · Clima templado en Cajamarca.");
    }
    return;
  }
  if (tipo === "resumen") {
    try {
      const data = await apiFetch("/api/resumen");
      actualizarBurbujaHolograma(
        "RESUMEN AXIS",
        `Mes actual: S/ ${Number(data.ingresos_mes).toFixed(2)} en ${plural(data.fichas_mes, "ficha", "fichas")}. Total histórico: ${plural(data.total_fichas, "ficha", "fichas")}.`
      );
    } catch (err) {
      actualizarBurbujaHolograma("ERROR", err.message);
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  renderizarCatalogos();
  actualizarCalculoAutomatico();

  document.getElementById("f-terapias").addEventListener("input", actualizarCalculoAutomatico);
  document.getElementById("f-terapias").addEventListener("change", actualizarCalculoAutomatico);

  document.getElementById("btn-toggle-clave").addEventListener("click", () => {
    const input = document.getElementById("login-clave");
    input.type = input.type === "password" ? "text" : "password";
  });

  document.getElementById("form-login").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("login-error");
    errEl.textContent = "";
    const usuario = document.getElementById("login-usuario").value;
    const clave = document.getElementById("login-clave").value;
    if (!usuario.trim() || !clave) {
      errEl.textContent = "Ingrese su usuario y contraseña.";
      return;
    }
    try {
      const res = await apiFetch("/api/login", {
        method: "POST",
        body: JSON.stringify({ usuario, clave }),
      });
      ESTADO.token = res.token;
      sessionStorage.setItem("axis_token", res.token);
      mostrarApp();
    } catch (err) {
      errEl.textContent = err.message;
    }
  });

  document.querySelectorAll(".nav-link[data-seccion]").forEach((btn) => {
    btn.addEventListener("click", () => {
      if (btn.dataset.seccion === "registrar" && !ESTADO.codigoEnEdicion) {
        limpiarFormularioFicha();
      }
      navegarA(btn.dataset.seccion);
    });
  });

  document.getElementById("btn-cerrar-sesion").addEventListener("click", async () => {
    try {
      await apiFetch("/api/logout", { method: "POST", body: JSON.stringify({}) });
    } catch (_) {}
    cerrarSesionLocal();
  });

  document.getElementById("btn-ir-nueva-cita").addEventListener("click", () => {
    navegarA("citas");
    sincronizarFichasParaCitas();
    ESTADO.autollenadoIgnorado = "";
    ocultarAutollenarCita();
    document.getElementById("form-cita").classList.remove("hidden");
  });

  document.getElementById("btn-abrir-form-cita").addEventListener("click", () => {
    const form = document.getElementById("form-cita");
    const seAbre = form.classList.contains("hidden");
    form.classList.toggle("hidden");
    if (seAbre) {
      sincronizarFichasParaCitas();
      ESTADO.autollenadoIgnorado = "";
      ocultarAutollenarCita();
    }
  });

  document.getElementById("btn-cancelar-cita").addEventListener("click", () => {
    document.getElementById("form-cita").reset();
    document.getElementById("cita-error").textContent = "";
    ESTADO.autollenadoIgnorado = "";
    ocultarAutollenarCita();
    document.getElementById("form-cita").classList.add("hidden");
  });

  // Autollenado al escribir Nombre o DNI en Programar nueva cita
  document.getElementById("cita-paciente").addEventListener("input", () => {
    ESTADO.autollenadoIgnorado = "";
    evaluarAutollenadoCita("nombre");
  });

  document.getElementById("cita-dni").addEventListener("input", () => {
    ESTADO.autollenadoIgnorado = "";
    evaluarAutollenadoCita("dni");
  });

  document.getElementById("cita-autollenar-box").addEventListener("click", (e) => {
    const btnAplicar = e.target.closest("[data-autofill-codigo]");
    if (btnAplicar) {
      aplicarAutollenadoCita(btnAplicar.dataset.autofillCodigo);
      return;
    }
    if (e.target.closest("[data-autofill-ignorar]")) {
      const nombreVal = document.getElementById("cita-paciente").value.trim();
      const dniVal = document.getElementById("cita-dni").value.trim();
      ESTADO.autollenadoIgnorado = `${normalizarTexto(nombreVal)}|${dniVal}`;
      ocultarAutollenarCita();
    }
  });

  document.getElementById("form-cita").addEventListener("submit", async (e) => {
    e.preventDefault();
    const errEl = document.getElementById("cita-error");
    errEl.textContent = "";
    const payload = {
      paciente: document.getElementById("cita-paciente").value,
      dni: document.getElementById("cita-dni").value,
      telefono: document.getElementById("cita-telefono").value,
      motivo: document.getElementById("cita-motivo").value,
      fecha: document.getElementById("cita-fecha").value,
      hora: document.getElementById("cita-hora").value,
    };
    try {
      await apiFetch("/api/citas", { method: "POST", body: JSON.stringify(payload) });
      document.getElementById("form-cita").reset();
      ESTADO.autollenadoIgnorado = "";
      ocultarAutollenarCita();
      document.getElementById("form-cita").classList.add("hidden");
      cargarCitas();
      actualizarBurbujaHolograma("CITA PROGRAMADA", `Cita registrada para ${payload.paciente} el ${payload.fecha}.`);
    } catch (err) {
      errEl.textContent = err.message;
    }
  });

  document.getElementById("btn-limpiar-ficha").addEventListener("click", limpiarFormularioFicha);

  document.getElementById("form-ficha").addEventListener("submit", async (e) => {
    e.preventDefault();
    const msg = document.getElementById("ficha-msg");
    msg.textContent = "";
    msg.className = "msg-feedback";

    const payload = {
      nombre: document.getElementById("f-nombre").value,
      dni: document.getElementById("f-dni").value,
      edad: document.getElementById("f-edad").value,
      telefono: document.getElementById("f-telefono").value,
      peso: document.getElementById("f-peso").value,
      talla: document.getElementById("f-talla").value,
      enfermedades: leerGrupoCatalogo("enfermedades", "f-enfermedades-extra"),
      dolores: leerGrupoCatalogo("dolores", "f-dolores-extra"),
      diagnostico: leerGrupoCatalogo("diagnostico", "f-diagnostico-extra"),
      terapias: document.getElementById("f-terapias").value,
      observaciones: document.getElementById("f-observaciones").value,
    };

    try {
      const esEdicion = Boolean(ESTADO.codigoEnEdicion);
      const url = esEdicion ? `/api/fichas/${ESTADO.codigoEnEdicion}` : "/api/fichas";
      const method = esEdicion ? "PUT" : "POST";
      const res = await apiFetch(url, { method, body: JSON.stringify(payload) });
      limpiarFormularioFicha();
      sincronizarFichasParaCitas();
      msg.textContent = res.mensaje;
      msg.classList.add("msg-ok");
      actualizarBurbujaHolograma("REGISTRO EXITOSO", res.mensaje);
    } catch (err) {
      msg.textContent = err.message;
      msg.classList.add("msg-error");
    }
  });

  document.querySelectorAll(".search-mode-btn").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".search-mode-btn").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      ESTADO.modoBusqueda = btn.dataset.modo;
      document.getElementById("busqueda-error").textContent = "";

      const boxInput = document.getElementById("box-busqueda-input");
      const boxHist = document.getElementById("box-controles-historial");
      const input = document.getElementById("input-busqueda");

      if (ESTADO.modoBusqueda === "historial") {
        boxInput.classList.add("hidden");
        boxHist.classList.remove("hidden");
        cargarHistorialFichas("recientes");
      } else {
        boxInput.classList.remove("hidden");
        boxHist.classList.add("hidden");
        input.value = "";
        input.placeholder =
          ESTADO.modoBusqueda === "nombre"
            ? "Ingrese nombre del paciente..."
            : ESTADO.modoBusqueda === "dni"
            ? "Ingrese DNI de 8 dígitos..."
            : "Ingrese código de ficha, ej. AX-4821...";
        input.focus();
      }
    });
  });

  const ejecutarBusqueda = async () => {
    const errEl = document.getElementById("busqueda-error");
    errEl.textContent = "";
    const q = document.getElementById("input-busqueda").value.trim();
    if (!q) {
      errEl.textContent = "Ingrese un valor antes de buscar.";
      return;
    }
    try {
      const data = await apiFetch(
        `/api/fichas/buscar?criterio=${encodeURIComponent(ESTADO.modoBusqueda)}&q=${encodeURIComponent(q)}`
      );
      renderizarTarjetasFichas(data.fichas || []);
    } catch (err) {
      errEl.textContent = err.message;
    }
  };

  document.getElementById("btn-ejecutar-busqueda").addEventListener("click", ejecutarBusqueda);
  document.getElementById("input-busqueda").addEventListener("keydown", (e) => {
    if (e.key === "Enter") ejecutarBusqueda();
  });

  document.querySelectorAll("[data-orden]").forEach((btn) => {
    btn.addEventListener("click", () => cargarHistorialFichas(btn.dataset.orden));
  });

  document.getElementById("btn-exportar-csv").addEventListener("click", () => {
    window.open(`/api/exportar-csv?token=${encodeURIComponent(ESTADO.token)}`, "_blank");
  });

  document.getElementById("btn-abrir-pdf-plantilla").addEventListener("click", () => {
    window.open(`/api/certificado-plantilla?token=${encodeURIComponent(ESTADO.token)}`, "_blank");
    setTimeout(cargarCertificados, 700);
  });

  document.getElementById("btn-abrir-plantilla-editable").addEventListener("click", abrirPlantillaCertificadoEditable);

  document.getElementById("btn-generar-cert-paciente").addEventListener("click", () => {
    const codigo = document.getElementById("select-paciente-cert").value;
    if (codigo) abrirCertificadoPaciente(codigo);
  });

  document.getElementById("btn-holograma").addEventListener("click", () => {
    document.getElementById("holo-menu").classList.toggle("hidden");
    if (window.HologramaAxis) {
      window.HologramaAxis.reaccionar();
    }
  });

  document.querySelectorAll(".holo-opt").forEach((btn) => {
    btn.addEventListener("click", () => accionHolograma(btn.dataset.holo));
  });

  document.getElementById("btn-imprimir-doc").addEventListener("click", () => window.print());
  document.getElementById("btn-cerrar-modal").addEventListener("click", () => {
    document.getElementById("modal-documento").classList.add("hidden");
  });

  if (ESTADO.token) {
    apiFetch("/api/resumen")
      .then(() => mostrarApp())
      .catch(() => cerrarSesionLocal());
  }
});