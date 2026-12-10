// ============================================ 

// RETO CAFETERO 

// Registro, inicio de sesión, juego, horarios y ranking 

// Cooperativa de Caficultores de Santander 

// ============================================ 

  

const SUPABASE_URL = "https://voqdqsoxlqwplhfjchrz.supabase.co"; 

const SUPABASE_KEY = "sb_publishable_NgaynrOUy74BRpZF-6x5kw_HkjhehPz"; 

  

const db = window.supabase.createClient(SUPABASE_URL, SUPABASE_KEY); 

  

// ============================================ 

// VARIABLES GLOBALES 

// ============================================ 

  

let participanteId = null; 

let dinamicaActual = null; 

let preguntas = []; 

let preguntaActual = 0; 

let intentoId = null; 

let puntosTotales = 0; 

let inicioPregunta = 0; 

let temporizador = null; 

let segundos = 20; 

let respondiendo = false; 

let pantallaAnteriorClasificacion = "pantalla-semanas"; 

let semanasDisponibles = []; 

let cargandoDinamicas = false; 

  

// Control de abandono: evita que un participante continúe un reto 

// después de cambiar de aplicación, pestaña o salir de la página. 

let abandonoDetectado = false; 

let registrandoAbandono = false; 

  

// ============================================ 

// ELEMENTOS HTML 

// ============================================ 

  

const $ = id => document.getElementById(id); 

  

// ============================================ 

// PANTALLAS Y MENSAJES 

// ============================================ 

  

function mostrar(pantalla) { 

  document.querySelectorAll(".pantalla").forEach(p => { 

    p.classList.add("oculto"); 

  }); 

  

  const destino = $(pantalla); 

  

  if (destino) { 

    destino.classList.remove("oculto"); 

  } 

} 

  

function mensaje(texto) { 

  alert(texto); 

} 

  

function establecerCarga(formulario, cargando, texto) { 

  const boton = formulario.querySelector('button[type="submit"]'); 

  

  if (!boton) return; 

  

  boton.disabled = cargando; 

  

  if (cargando) { 

    boton.dataset.textoOriginal = boton.textContent; 

    boton.textContent = texto; 

  } else { 

    boton.textContent = boton.dataset.textoOriginal || "ENVIAR"; 

  } 

} 

  

// ============================================ 

// CONTROL DE FECHAS Y HORARIOS 

// Hora oficial: Colombia 

// ============================================ 

  

function obtenerEstadoHorario(dinamica) { 

  const ahora = Date.now(); 

  

  if (!dinamica.opens_at || !dinamica.closes_at) { 

    return "sin_programacion"; 

  } 

  

  const apertura = new Date(dinamica.opens_at).getTime(); 

  const cierre = new Date(dinamica.closes_at).getTime(); 

  

  if ( 

    Number.isNaN(apertura) || 

    Number.isNaN(cierre) 

  ) { 

    return "sin_programacion"; 

  } 

  

  if (ahora < apertura) { 

    return "pendiente"; 

  } 

  

  if (ahora > cierre) { 

    return "cerrada"; 

  } 

  

  return "abierta"; 

} 

  

function formatearFechaColombia(fecha) { 

  if (!fecha) return ""; 

  

  return new Intl.DateTimeFormat("es-CO", { 

    timeZone: "America/Bogota", 

    day: "numeric", 

    month: "long", 

    hour: "numeric", 

    minute: "2-digit", 

    hour12: true 

  }).format(new Date(fecha)); 

} 

  

// ============================================ 

// USUARIO Y AUTENTICACIÓN 

// ============================================ 

  

function crearCorreoInterno(usuario) { 

  return `${usuario.toLowerCase().trim()}@reto-cafetero.com`; 

} 

  

function validarUsuario(usuario) { 

  return /^[a-z0-9._-]{3,24}$/.test(usuario); 

} 

  

async function recuperarParticipante() { 

  const { data, error } = await db.rpc("get_my_participant_id"); 

  

  if (error) throw error; 

  

  participanteId = data; 

  

  if (!participanteId) { 

    throw new Error( 

      "La cuenta no tiene un participante asociado. Contacta al administrador." 

    ); 

  } 

  

  await cargarSemanas(); 

} 

  

// Comprueba el rol administrativo usando la función SQL protegida. 

async function esAdministradorActual() { 

  const { data, error } = await db.rpc("es_administrador"); 

  

  if (error) throw error; 

  

  return data === true; 

} 

  

// Dirige al usuario a su pantalla según sus permisos. 

async function dirigirUsuarioSegunRol() { 

  const administrador = await esAdministradorActual(); 

  

  if (administrador) { 

    participanteId = null; 

    mostrar("pantalla-admin"); 

    return; 

  } 

  

  await recuperarParticipante(); 

} 

  

// ============================================ 

// INICIO 

// ============================================ 

  

$("btn-comenzar").addEventListener("click", () => { 

  mostrar("pantalla-login"); 

}); 

  

$("btn-ir-registro").addEventListener("click", () => { 

  mostrar("pantalla-registro"); 

}); 

  

$("btn-ir-login").addEventListener("click", () => { 

  mostrar("pantalla-login"); 

}); 

  

// ============================================ 

// CREAR CUENTA 

// ============================================ 

  

$("form-registro").addEventListener("submit", async e => { 

  e.preventDefault(); 

  

  const formulario = e.target; 

  const nombre = $("nombre-completo").value.trim(); 

  const usuario = $("usuario-registro").value.trim().toLowerCase(); 

  const contrasena = $("contrasena-registro").value; 

  

  if (nombre.length < 3) { 

    return mensaje("Escribe tu nombre completo."); 

  } 

  

  if (!validarUsuario(usuario)) { 

    return mensaje( 

      "El usuario debe tener entre 3 y 24 caracteres. Usa letras sin tildes, números, punto, guion o guion bajo." 

    ); 

  } 

  

  if (contrasena.length < 8) { 

    return mensaje("La contraseña debe tener mínimo 8 caracteres."); 

  } 

  

  establecerCarga(formulario, true, "CREANDO CUENTA..."); 

  

  try { 

    const correoInterno = crearCorreoInterno(usuario); 

  

    const { data, error } = await db.auth.signUp({ 

      email: correoInterno, 

      password: contrasena, 

      options: { 

        data: { 

          username: usuario, 

          display_name: nombre 

        } 

      } 

    }); 

  

    if (error) throw error; 

  

    if (!data.session) { 

      throw new Error( 

        "La cuenta se creó, pero no se inició sesión. Verifica que la confirmación de correo esté desactivada en Supabase." 

      ); 

    } 

  

    const { 

      data: idParticipante, 

      error: errorRegistro 

    } = await db.rpc("register_participant", { 

      p_username: usuario, 

      p_display_name: nombre 

    }); 

  

    if (errorRegistro) throw errorRegistro; 

  

    participanteId = idParticipante; 

  

    mensaje( 

      "¡Tu cuenta fue creada correctamente! Bienvenido al RETO CAFETERO." 

    ); 

  

    formulario.reset(); 

  

    await cargarSemanas(); 

  

  } catch (error) { 

    console.error("Error al crear cuenta:", error); 

  

    const detalle = error.message?.toLowerCase() || ""; 

  

    if ( 

      detalle.includes("already registered") || 

      detalle.includes("already been registered") 

    ) { 

      mensaje("Ese nombre de usuario ya está registrado. Elige otro."); 

  

    } else if ( 

      detalle.includes("duplicate key") || 

      detalle.includes("unique constraint") 

    ) { 

      mensaje("Ese nombre de usuario ya existe. Elige otro."); 

  

    } else { 

      mensaje("No se pudo crear la cuenta: " + error.message); 

    } 

  

  } finally { 

    establecerCarga(formulario, false); 

  } 

}); 

  

// ============================================ 

// INICIAR SESIÓN 

// ============================================ 

  

$("form-login").addEventListener("submit", async e => { 

  e.preventDefault(); 

  

  const formulario = e.target; 

  const usuario = $("usuario-login").value.trim().toLowerCase(); 

  const contrasena = $("contrasena-login").value; 

  

  if (!validarUsuario(usuario)) { 

    return mensaje("Escribe un nombre de usuario válido."); 

  } 

  

  establecerCarga(formulario, true, "INGRESANDO..."); 

  

  try { 

    const correoInterno = crearCorreoInterno(usuario); 

  

    const { error } = await db.auth.signInWithPassword({ 

      email: correoInterno, 

      password: contrasena 

    }); 

  

    if (error) throw error; 

  

    await dirigirUsuarioSegunRol(); 

  

    formulario.reset(); 

  

  } catch (error) { 

    console.error("Error al iniciar sesión:", error); 

  

    if ( 

      error.message?.toLowerCase().includes("invalid login credentials") 

    ) { 

      mensaje("Usuario o contraseña incorrectos."); 

    } else { 

      mensaje("No se pudo iniciar sesión: " + error.message); 

    } 

  

  } finally { 

    establecerCarga(formulario, false); 

  } 

}); 

  

// ============================================ 

// RECUPERAR SESIÓN AL VOLVER A LA APLICACIÓN 

// ============================================ 

  

async function comprobarSesion() { 

  try { 

    const { data, error } = await db.auth.getSession(); 

  

    if (error) throw error; 

  

    if (data.session) { 

      await dirigirUsuarioSegunRol(); 

    } else { 

      mostrar("pantalla-inicio"); 

    } 

  

  } catch (error) { 

    console.error("Error al recuperar sesión:", error); 

    mostrar("pantalla-inicio"); 

  } 

} 

  

comprobarSesion(); 

  

// ============================================ 

// CERRAR SESIÓN 

// ============================================ 

  

async function cerrarSesionActual() { 

  const confirmar = confirm("¿Quieres cerrar tu sesión?"); 

  

  if (!confirmar) return; 

  

  clearInterval(temporizador); 

  temporizador = null; 

  

  const { error } = await db.auth.signOut(); 

  

  if (error) { 

    mensaje("No se pudo cerrar la sesión: " + error.message); 

    return; 

  } 

  

  participanteId = null; 

  intentoId = null; 

  dinamicaActual = null; 

  preguntas = []; 

  preguntaActual = 0; 

  puntosTotales = 0; 

  

  $("resultado-restablecimiento").classList.add("oculto"); 

  $("clave-temporal-generada").textContent = ""; 

  $("usuario-restablecimiento").value = ""; 

  

  mostrar("pantalla-inicio"); 

} 

  

$("btn-cerrar-sesion").addEventListener("click", cerrarSesionActual); 

$("btn-admin-cerrar-sesion").addEventListener("click", cerrarSesionActual); 

  

// ============================================ 

// PANEL DE ADMINISTRACIÓN 

// ============================================ 

  

$("form-restablecer-clave").addEventListener("submit", async e => { 

  e.preventDefault(); 

  

  const formulario = e.target; 

  const usuario = $("usuario-restablecimiento").value.trim().toLowerCase(); 

  

  if (!validarUsuario(usuario)) { 

    return mensaje("Escribe un nombre de usuario válido."); 

  } 

  

  establecerCarga(formulario, true, "GENERANDO CLAVE..."); 

  

  try { 

    const { data, error } = await db.functions.invoke( 

      "restablecer-clave", 

      { body: { username: usuario } } 

    ); 

  

    if (error) throw error; 

  

    if (!data?.success || !data?.temporaryPassword) { 

      throw new Error( 

        data?.error || "No se pudo generar la contraseña temporal." 

      ); 

    } 

  

    $("usuario-restablecimiento").value = usuario; 

    $("clave-temporal-generada").textContent = data.temporaryPassword; 

    $("resultado-restablecimiento").classList.remove("oculto"); 

  

    $("mensaje-restablecimiento").textContent = 

      `Contraseña temporal creada para ${usuario}. Entrégala al participante de forma privada.`; 

  

  } catch (error) { 

    console.error("Error al restablecer contraseña:", error); 

  

    mensaje( 

      error.message || "No se pudo restablecer la contraseña. Intenta nuevamente." 

    ); 

  

  } finally { 

    establecerCarga(formulario, false); 

  } 

}); 

  

$("btn-copiar-clave-temporal").addEventListener("click", async () => { 

  const clave = $("clave-temporal-generada").textContent; 

  

  if (!clave) return; 

  

  try { 

    await navigator.clipboard.writeText(clave); 

    mensaje("Contraseña temporal copiada."); 

  } catch { 

    mensaje("No se pudo copiar automáticamente. Selecciona y copia la contraseña."); 

  } 

}); 

  

// ============================================ 

// CARGAR SEMANAS 

// ============================================ 

  

async function cargarSemanas() { 

  try { 

    const { data, error } = await db 

      .from("weeks") 

      .select("*") 

      .order("id"); 

  

    if (error) throw error; 

  

    semanasDisponibles = data || []; 

  

    const lista = $("lista-semanas"); 

    lista.innerHTML = ""; 

  

    semanasDisponibles.forEach(semana => { 

      const boton = document.createElement("button"); 

  

      boton.type = "button"; 

      boton.className = "btn-principal"; 

      boton.textContent = semana.title || `Semana ${semana.id}`; 

  

      boton.addEventListener("click", () => { 

        cargarDinamicas(semana.id); 

      }); 

  

      lista.appendChild(boton); 

    }); 

  

    if (!semanasDisponibles.length) { 

      lista.textContent = "Todavía no hay semanas disponibles."; 

    } 

  

    llenarSelectorSemanasRanking(); 

    mostrar("pantalla-semanas"); 

  

  } catch (error) { 

    console.error("Error al cargar semanas:", error); 

  

    mensaje("No se pudieron cargar las semanas: " + error.message); 

  } 

} 

  

// ============================================ 

// BOTÓN PARA VOLVER A LA LISTA DE SEMANAS 

// ============================================ 

  

function agregarBotonVolverSemanas(lista) { 

  const botonVolver = document.createElement("button"); 

  botonVolver.type = "button"; 

  botonVolver.className = "btn-principal"; 

  botonVolver.textContent = "VOLVER A LAS SEMANAS"; 

  

  botonVolver.addEventListener("click", () => { 

    cargarSemanas(); 

  }); 

  

  lista.appendChild(botonVolver); 

} 

  

// ============================================ 

// CARGAR DINÁMICAS 

// HORARIOS + DESBLOQUEO SECUENCIAL 

// ============================================ 

  

async function cargarDinamicas(semanaId) { 

  if (cargandoDinamicas) return; 

  

  cargandoDinamicas = true; 

  

  try { 

    const { data, error } = await db 

      .from("dynamics") 

      .select("*") 

      .eq("week_id", semanaId) 

      .eq("is_active", true) 

      .order("number"); 

  

    if (error) throw error; 

  

    const lista = $("lista-dinamicas"); 

    lista.innerHTML = ""; 

  

    const dinamicas = data || []; 

  

    if (!dinamicas.length) { 

      lista.textContent = "No hay retos activos todavía."; 

      agregarBotonVolverSemanas(lista); 

      mostrar("pantalla-dinamicas"); 

      return; 

    } 

  

    const idsDinamicas = dinamicas.map(d => d.id); 

  

    const { 

      data: intentos, 

      error: errorIntentos 

    } = await db 

      .from("attempts") 

      .select("dynamic_id, status, total_points") 

      .eq("participant_id", participanteId) 

      .in("dynamic_id", idsDinamicas); 

  

    if (errorIntentos) throw errorIntentos; 

  

    const intentosPorDinamica = new Map( 

      (intentos || []).map(intento => [ 

        String(intento.dynamic_id), 

        intento 

      ]) 

    ); 

  

    let anterioresCompletadas = true; 

  

    dinamicas.forEach(dinamica => { 

      const intento = intentosPorDinamica.get(String(dinamica.id)); 

  

      const completada = intento?.status === "completed"; 

      const enCurso = intento?.status === "in_progress"; 

      const bloqueadaPorAbandono = intento?.status === "expired"; 

  

      // Un reto completado o abandonado permite desbloquear el siguiente. 

      // El reto abandonado permanece bloqueado y no se puede repetir. 

      const resuelta = completada || bloqueadaPorAbandono; 

  

      const horario = obtenerEstadoHorario(dinamica); 

      const desbloqueada = anterioresCompletadas; 

  

      const boton = document.createElement("button"); 

  

      boton.type = "button"; 

      boton.className = "btn-principal"; 

  

      const titulo = 

        dinamica.title || `Reto ${dinamica.number}`; 

  

      if (completada) { 

        boton.textContent = 

          `${titulo} · Completado (${Number( 

            intento.total_points || 0 

          ).toLocaleString("es-CO")} puntos)`; 

  

      } else if (bloqueadaPorAbandono) { 

        boton.textContent = `${titulo} · Bloqueado por abandono`; 

  

      } else if (horario === "sin_programacion") { 

        boton.textContent = `${titulo} · Sin programación`; 

  

      } else if (horario === "pendiente") { 

        boton.textContent = 

          `${titulo} · Disponible desde ${formatearFechaColombia( 

            dinamica.opens_at 

          )}`; 

  

      } else if (horario === "cerrada") { 

        boton.textContent = `${titulo} · Plazo finalizado`; 

  

      } else if (!desbloqueada) { 

        boton.textContent = `${titulo} · Completa el reto anterior`; 

  

      } else if (enCurso) { 

        boton.textContent = `${titulo} · Continuar`; 

  

      } else { 

        boton.textContent = `${titulo} · Disponible`; 

      } 

  

      boton.disabled = bloqueadaPorAbandono; 

  

      boton.addEventListener("click", () => { 

        if (bloqueadaPorAbandono) { 

          mensaje( 

            "Este reto quedó bloqueado porque saliste de la aplicación durante su desarrollo. No es posible volver a intentarlo." 

          ); 

          return; 

        } 

  

        if (completada) { 

          mensaje( 

            `Ya completaste esta dinámica con ${Number( 

              intento.total_points || 0 

            ).toLocaleString("es-CO")} puntos.` 

          ); 

          return; 

        } 

  

        if (horario === "sin_programacion") { 

          mensaje("Este reto todavía no tiene fechas programadas."); 

          return; 

        } 

  

        if (horario === "pendiente") { 

          mensaje( 

            `Este reto estará disponible desde el ${formatearFechaColombia( 

              dinamica.opens_at 

            )}.` 

          ); 

          return; 

        } 

  

        if (horario === "cerrada") { 

          mensaje("El plazo para realizar este reto ya terminó."); 

          return; 

        } 

  

        if (!desbloqueada) { 

          mensaje("Primero debes completar la dinámica anterior."); 

          return; 

        } 

  

        iniciarReto(dinamica); 

      }); 

  

      lista.appendChild(boton); 

  

      anterioresCompletadas = 

        anterioresCompletadas && resuelta; 

    }); 

  

    agregarBotonVolverSemanas(lista); 

    mostrar("pantalla-dinamicas"); 

  

  } catch (error) { 

    console.error("Error al cargar dinámicas:", error); 

  

    mensaje("No se pudieron cargar los retos: " + error.message); 

  

  } finally { 

    cargandoDinamicas = false; 

  } 

} 

  

// ============================================ 

// INICIAR O RECUPERAR RETO 

// ============================================ 

  

async function iniciarReto(dinamica) { 

  if (!participanteId) { 

    return mensaje("Debes iniciar sesión nuevamente."); 

  } 

  

  const estadoHorario = obtenerEstadoHorario(dinamica); 

  

  if (estadoHorario === "pendiente") { 

    return mensaje( 

      `Este reto estará disponible desde el ${formatearFechaColombia( 

        dinamica.opens_at 

      )}.` 

    ); 

  } 

  

  if (estadoHorario === "cerrada") { 

    return mensaje( 

      "El plazo para realizar o recuperar este reto ya terminó." 

    ); 

  } 

  

  if (estadoHorario === "sin_programacion") { 

    return mensaje( 

      "Este reto todavía no tiene fechas programadas." 

    ); 

  } 

  

  dinamicaActual = dinamica; 

  

  try { 

    preguntaActual = 0; 

    puntosTotales = 0; 

    respondiendo = false; 

    intentoId = null; 

    abandonoDetectado = false; 

    registrandoAbandono = false; 

  

    clearInterval(temporizador); 

    temporizador = null; 

  

    const { data, error } = await db 

      .from("game_questions") 

      .select("*") 

      .eq("dynamic_id", dinamica.id) 

      .order("number"); 

  

    if (error) throw error; 

  

    if (!data || !data.length) { 

      return mensaje("Este reto todavía no tiene preguntas."); 

    } 

  

    preguntas = data; 

  

    const { 

      data: existente, 

      error: errorConsulta 

    } = await db 

      .from("attempts") 

      .select("id, status, total_points") 

      .eq("participant_id", participanteId) 

      .eq("dynamic_id", dinamica.id) 

      .maybeSingle(); 

  

    if (errorConsulta) throw errorConsulta; 

  

    if (existente && existente.status === "completed") { 

      return mensaje( 

        `Ya completaste esta dinámica con ${Number( 

          existente.total_points || 0 

        ).toLocaleString("es-CO")} puntos. Tu resultado está guardado.` 

      ); 

    } 

  

    if (existente && existente.status === "expired") { 

      return mensaje( 

        "Este reto quedó bloqueado porque saliste de la aplicación durante su desarrollo. No es posible volver a intentarlo." 

      ); 

    } 

  

    if (existente && existente.status === "in_progress") { 

      intentoId = existente.id; 

  

      const { 

        data: progreso, 

        error: errorProgreso 

      } = await db.rpc( 

        "get_attempt_progress", 

        { p_attempt_id: intentoId } 

      ); 

  

      if (errorProgreso) throw errorProgreso; 

  

      puntosTotales = Number( 

        progreso?.total_points ?? existente.total_points ?? 0 

      ); 

  

      const respondidas = new Set( 

        (progreso?.answered_question_ids || []).map(String) 

      ); 

  

      preguntaActual = preguntas.findIndex( 

        pregunta => !respondidas.has(String(pregunta.id)) 

      ); 

  

      if (preguntaActual === -1) { 

        preguntaActual = preguntas.length; 

        await finalizarReto(); 

        return; 

      } 

  

      mensaje( 

        `¡Vamos a continuar! Retomas desde la pregunta ${preguntaActual + 1}.` 

      ); 

  

      mostrar("pantalla-juego"); 

      mostrarPregunta(); 

  

      return; 

    } 

  

    const { 

      data: intento, 

      error: errorIntento 

    } = await db 

      .from("attempts") 

      .insert({ 

        participant_id: participanteId, 

        dynamic_id: dinamica.id, 

        status: "in_progress", 

        total_points: 0 

      }) 

      .select("id") 

      .single(); 

  

    if (errorIntento) throw errorIntento; 

  

    intentoId = intento.id; 

  

    mostrar("pantalla-juego"); 

    mostrarPregunta(); 

  

  } catch (error) { 

    console.error("Error al iniciar o recuperar reto:", error); 

  

    mensaje( 

      "No se pudo iniciar o recuperar el reto: " + error.message 

    ); 

  } 

} 

  

// ============================================ 

// MOSTRAR PREGUNTAS 

// ============================================ 

  

function mostrarPregunta() { 

  clearInterval(temporizador); 

  temporizador = null; 

  respondiendo = false; 

  

  if (preguntaActual >= preguntas.length) { 

    finalizarReto(); 

    return; 

  } 

  

  const pregunta = preguntas[preguntaActual]; 

  

  segundos = pregunta.time_limit_seconds || 20; 

  inicioPregunta = Date.now(); 

  

  $("numero-pregunta").textContent = 

    `Pregunta ${preguntaActual + 1} de ${preguntas.length}`; 

  

  $("cronometro").textContent = segundos; 

  $("puntos").textContent = `${puntosTotales} puntos`; 

  $("enunciado-pregunta").textContent = pregunta.prompt; 

  $("mensaje-respuesta").textContent = ""; 

  

  $("barra-progreso").style.width = 

    `${(preguntaActual / preguntas.length) * 100}%`; 

  

  const opciones = $("opciones-respuesta"); 

  opciones.innerHTML = ""; 

  

  let respuestas = pregunta.options || []; 

  

  if (typeof respuestas === "string") { 

    try { 

      respuestas = JSON.parse(respuestas); 

    } catch { 

      respuestas = respuestas.split(","); 

    } 

  } 

  

  if (!Array.isArray(respuestas)) { 

    respuestas = []; 

  } 

  

  respuestas.forEach(opcion => { 

    const boton = document.createElement("button"); 

    boton.type = "button"; 

  

    boton.className = "btn-principal"; 

    boton.textContent = opcion; 

  

    boton.addEventListener("click", () => { 

      responder(opcion); 

    }); 

  

    opciones.appendChild(boton); 

  }); 

  

  temporizador = setInterval(() => { 

    segundos--; 

  

    $("cronometro").textContent = segundos; 

  

    if (segundos <= 0) { 

      responder(null); 

    } 

  }, 1000); 

} 

  

// ============================================ 

// REGISTRAR RESPUESTA Y PUNTOS 

// ============================================ 

  

async function responder(respuesta) { 

  if (abandonoDetectado || registrandoAbandono) return; 

  if (respondiendo || temporizador === null) return; 

  

  respondiendo = true; 

  

  clearInterval(temporizador); 

  temporizador = null; 

  

  const pregunta = preguntas[preguntaActual]; 

  

  const tiempoMs = Math.min( 

    Date.now() - inicioPregunta, 

    20000 

  ); 

  

  $("opciones-respuesta") 

    .querySelectorAll("button") 

    .forEach(boton => { 

      boton.disabled = true; 

    }); 

  

  try { 

    const { data, error } = await db.rpc( 

      "submit_game_answer", 

      { 

        p_attempt_id: intentoId, 

        p_question_id: pregunta.id, 

        p_answer: respuesta === null ? "" : String(respuesta), 

        p_response_time_ms: tiempoMs 

      } 

    ); 

  

    if (error) throw error; 

  

    const resultado = data || {}; 

  

    const puntosGanados = Number( 

      resultado.points_awarded || 0 

    ); 

  

    puntosTotales = Number( 

      resultado.total_points ?? 

      (puntosTotales + puntosGanados) 

    ); 

  

    $("puntos").textContent = 

      `${puntosTotales} puntos`; 

  

    $("mensaje-respuesta").textContent = 

      resultado.is_correct 

        ? `¡Correcto! +${puntosGanados} puntos` 

        : "Respuesta incorrecta."; 

  

    preguntaActual++; 

  

    setTimeout(mostrarPregunta, 1200); 

  

  } catch (error) { 

    console.error("Error al guardar respuesta:", error); 

  

    mensaje( 

      "No se pudo registrar tu respuesta: " + error.message 

    ); 

  

    respondiendo = false; 

    mostrarPregunta(); 

  } 

} 

  

// ============================================ 

// FINALIZAR RETO 

// ============================================ 

  

async function finalizarReto() { 

  clearInterval(temporizador); 

  temporizador = null; 

  

  if (!intentoId) { 

    return mensaje("No se encontró el intento que deseas finalizar."); 

  } 

  

  try { 

    const { data, error } = await db.rpc( 

      "finish_game_attempt", 

      { 

        p_attempt_id: intentoId 

      } 

    ); 

  

    if (error) throw error; 

  

    if (data && data.success === false) { 

      throw new Error( 

        data.message || "No se pudo finalizar el intento." 

      ); 

    } 

  

    puntosTotales = Number( 

      data?.total_points ?? puntosTotales 

    ); 

  

    $("puntuacion-final").textContent = puntosTotales; 

  

    $("detalle-puntuacion").textContent = 

      "Has terminado todas las preguntas de este reto."; 

  

    $("barra-progreso").style.width = "100%"; 

  

    mostrar("pantalla-resultados"); 

  

  } catch (error) { 

    console.error("Error al finalizar:", error); 

  

    mensaje( 

      "No se pudieron guardar los resultados: " + error.message 

    ); 

  } 

} 

  

// ============================================ 

// CONTINUAR DESPUÉS DE LOS RESULTADOS 

// ============================================ 

  

$("btn-continuar").addEventListener("click", () => { 

  if (dinamicaActual) { 

    cargarDinamicas(dinamicaActual.week_id); 

  } 

}); 

  

// ============================================ 

// CLASIFICACIÓN 

// ============================================ 

  

function llenarSelectorSemanasRanking() { 

  const selector = $("selector-semana-ranking"); 

  

  if (!selector) return; 

  

  const valorAnterior = selector.value; 

  

  selector.innerHTML = ""; 

  

  semanasDisponibles.forEach(semana => { 

    const opcion = document.createElement("option"); 

    opcion.value = semana.id; 

    opcion.textContent = 

      semana.title || `Semana ${semana.id}`; 

  

    selector.appendChild(opcion); 

  }); 

  

  if ( 

    valorAnterior && 

    semanasDisponibles.some( 

      s => String(s.id) === valorAnterior 

    ) 

  ) { 

    selector.value = valorAnterior; 

  } 

} 

  

function abrirClasificacion(origen) { 

  pantallaAnteriorClasificacion = 

    origen || "pantalla-semanas"; 

  

  llenarSelectorSemanasRanking(); 

  

  mostrar("pantalla-clasificacion"); 

  

  cargarClasificacion(); 

} 

  

async function cargarClasificacion() { 

  await Promise.all([ 

    cargarRankingSemanal(), 

    cargarRankingAcumulado() 

  ]); 

} 

  

function agregarCelda(fila, contenido) { 

  const celda = document.createElement("td"); 

  celda.textContent = contenido; 

  fila.appendChild(celda); 

} 

  

// ============================================ 

// RANKING SEMANAL 

// ============================================ 

  

async function cargarRankingSemanal() { 

  const cuerpo = $("ranking-semanal"); 

  const selector = $("selector-semana-ranking"); 

  

  if (!cuerpo || !selector) return; 

  

  cuerpo.innerHTML = 

    '<tr><td colspan="3">Cargando clasificación...</td></tr>'; 

  

  try { 

    if (!selector.value) { 

      cuerpo.innerHTML = 

        '<tr><td colspan="3">Selecciona una semana.</td></tr>'; 

  

      return; 

    } 

  

    const { data, error } = await db 

      .from("leaderboard") 

      .select( 

        "participant_id, display_name, weekly_points" 

      ) 

      .eq("week_id", selector.value) 

      .order("weekly_points", { 

        ascending: false 

      }); 

  

    if (error) throw error; 

  

    cuerpo.innerHTML = ""; 

  

    if (!data || !data.length) { 

      cuerpo.innerHTML = 

        '<tr><td colspan="3">Aún no hay participantes con puntos en esta semana.</td></tr>'; 

  

      return; 

    } 

  

    data.forEach((persona, i) => { 

      const fila = document.createElement("tr"); 

  

      agregarCelda(fila, i + 1); 

  

      agregarCelda( 

        fila, 

        persona.display_name || "Participante" 

      ); 

  

      agregarCelda( 

        fila, 

        Number( 

          persona.weekly_points || 0 

        ).toLocaleString("es-CO") 

      ); 

  

      cuerpo.appendChild(fila); 

    }); 

  

  } catch (error) { 

    console.error("Error en ranking semanal:", error); 

  

    cuerpo.innerHTML = 

      '<tr><td colspan="3">No se pudo cargar la clasificación semanal.</td></tr>'; 

  } 

} 

  

// ============================================ 

// RANKING ACUMULADO 

// ============================================ 

  

async function cargarRankingAcumulado() { 

  const cuerpo = $("ranking-acumulado"); 

  

  if (!cuerpo) return; 

  

  cuerpo.innerHTML = 

    '<tr><td colspan="3">Cargando clasificación...</td></tr>'; 

  

  try { 

    const { data, error } = await db 

      .from("leaderboard") 

      .select( 

        "participant_id, display_name, cumulative_points" 

      ) 

      .order("cumulative_points", { 

        ascending: false 

      }); 

  

    if (error) throw error; 

  

    const unicos = new Map(); 

  

    (data || []).forEach(persona => { 

      const anterior = unicos.get( 

        persona.participant_id 

      ); 

  

      if ( 

        !anterior || 

        Number(persona.cumulative_points || 0) > 

        Number(anterior.cumulative_points || 0) 

      ) { 

        unicos.set( 

          persona.participant_id, 

          persona 

        ); 

      } 

    }); 

  

    const ordenados = Array.from( 

      unicos.values() 

    ).sort( 

      (a, b) => 

        Number(b.cumulative_points || 0) - 

        Number(a.cumulative_points || 0) 

    ); 

  

    cuerpo.innerHTML = ""; 

  

    if (!ordenados.length) { 

      cuerpo.innerHTML = 

        '<tr><td colspan="3">Aún no hay puntuaciones acumuladas.</td></tr>'; 

  

      return; 

    } 

  

    ordenados.forEach((persona, i) => { 

      const fila = document.createElement("tr"); 

  

      agregarCelda(fila, i + 1); 

  

      agregarCelda( 

        fila, 

        persona.display_name || "Participante" 

      ); 

  

      agregarCelda( 

        fila, 

        Number( 

          persona.cumulative_points || 0 

        ).toLocaleString("es-CO") 

      ); 

  

      cuerpo.appendChild(fila); 

    }); 

  

  } catch (error) { 

    console.error("Error en ranking acumulado:", error); 

  

    cuerpo.innerHTML = 

      '<tr><td colspan="3">No se pudo cargar la clasificación acumulada.</td></tr>'; 

  } 

} 

  

// ============================================ 

// BOTONES DE CLASIFICACIÓN 

// ============================================ 

  

$("btn-ver-clasificacion").addEventListener("click", () => { 

  abrirClasificacion("pantalla-semanas"); 

}); 

  

$("btn-clasificacion-dinamicas").addEventListener("click", () => { 

  abrirClasificacion("pantalla-dinamicas"); 

}); 

  

$("btn-volver-clasificacion").addEventListener("click", () => { 

  // Siempre regresar al selector de las cinco semanas. 

  cargarSemanas(); 

}); 

  

$("selector-semana-ranking").addEventListener("change", () => { 

  cargarRankingSemanal(); 

}); 

  

// ============================================ 

// BLOQUEO POR ABANDONO DE LA APLICACIÓN 

// ============================================ 

  

// Solo se considera abandono si el participante tiene un intento activo 

// y la pantalla del juego está visible. Cambiar a otra aplicación o pestaña 

// normalmente dispara "visibilitychange" con document.hidden = true. 

async function bloquearPorAbandono(motivo = "salida_de_la_aplicacion") { 

  if (!intentoId || abandonoDetectado || registrandoAbandono) return; 

  

  const pantallaJuego = $("pantalla-juego"); 

  if (!pantallaJuego || pantallaJuego.classList.contains("oculto")) return; 

  

  abandonoDetectado = true; 

  registrandoAbandono = true; 

  

  clearInterval(temporizador); 

  temporizador = null; 

  respondiendo = true; 

  

  $("opciones-respuesta") 

    .querySelectorAll("button") 

    .forEach(boton => { 

      boton.disabled = true; 

    }); 

  

  $("mensaje-respuesta").textContent = 

    "Reto bloqueado por salir de la aplicación. Registrando el abandono..."; 

  

  const intentoAbandonado = intentoId; 

  

  try { 

    const { data, error } = await db.rpc("abandon_game_attempt", { 

      p_attempt_id: intentoAbandonado 

    }); 

  

    if (error) throw error; 

  

    if (data && data.success === false) { 

      throw new Error(data.message || "No se pudo registrar el abandono."); 

    } 

  

    // Guardar la semana antes de limpiar la dinámica actual. 

    const semanaIdAbandonada = dinamicaActual?.week_id || null; 

  

    // El intento queda marcado en el servidor como expirado y en cero. 

    intentoId = null; 

    dinamicaActual = null; 

    preguntas = []; 

    preguntaActual = 0; 

    puntosTotales = 0; 

  

    $("mensaje-respuesta").textContent = 

      "Este reto quedó bloqueado por abandono. No puedes volver a ingresar."; 

  

    if (participanteId && semanaIdAbandonada) { 

      // Recargar las dinámicas para mostrar el reto como bloqueado. 

      await cargarDinamicas(semanaIdAbandonada); 

    } else { 

      mostrar("pantalla-dinamicas"); 

    } 

  

  } catch (error) { 

    console.error("No se pudo registrar el abandono:", motivo, error); 

  

    // Se mantiene bloqueada la interfaz localmente. Si no hay conexión, 

    // el servidor podría no haber recibido la orden; por eso se informa. 

    $("mensaje-respuesta").textContent = 

      "El reto se bloqueó en este dispositivo, pero no se pudo confirmar el registro en el servidor. No cierres esta pantalla y contacta al administrador."; 

  

    mensaje( 

      "Se detectó que saliste de la aplicación. No puedes continuar este reto. " + 

      "Sin embargo, no fue posible confirmar el bloqueo en el servidor. " + 

      "Contacta al administrador para verificar tu intento." 

    ); 

  

  } finally { 

    registrandoAbandono = false; 

  } 

} 

  

// Detecta el cambio de aplicación/pestaña en navegadores móviles y de escritorio. 

document.addEventListener("visibilitychange", () => { 

  if (document.visibilityState === "hidden") { 

    bloquearPorAbandono("visibilitychange"); 

  } 

}); 

  

// También cubre la salida o navegación fuera de la página. 

window.addEventListener("pagehide", () => { 

  bloquearPorAbandono("pagehide"); 

}); 

  

// ============================================ 

// MENSAJE DE INICIO 

// ============================================ 

  

console.log( 

  "RETO CAFETERO: sistema de cuentas, horarios, dinámicas y clasificación cargado." 

); 
