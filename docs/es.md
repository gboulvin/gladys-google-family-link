# Google Family Link

Bloquee los dispositivos de sus hijos y siga su tiempo de pantalla desde Gladys, mediante Google Family Link.

## Instalación

1. En Gladys, abra **Integraciones** y después la tienda de integraciones externas.
2. Busque **Google Family Link** y haga clic en **Instalar**.
3. Espere a que arranque el contenedor: la integración aparece en la lista.

## Configuración

Google no tiene una API pública de Family Link: la integración usa los mismos puntos de acceso privados que la página web de Family Link, con las cookies de una sesión de Google. Google no los documenta y pueden cambiar; la integración funciona solo por la nube.

1. Inicie sesión en [families.google.com](https://families.google.com/families) con la cuenta de los padres.
2. Abra las herramientas de desarrollo del navegador (pestaña Red), recargue, elija una petición a Google y copie su cabecera de petición **Cookie**. Debe contener `SAPISID`.
3. Péguela en el campo **Cookies de Google** de la integración y guarde. El valor se guarda como secreto y nunca se registra.
4. Opcional: cambie el **intervalo de actualización** (de 60 s a 1 h, 5 minutos por defecto).

Las cookies caducan. Cuando Google las rechaza, el estado lo indica: pegue unas nuevas.

## Uso

Inicie una búsqueda en la pestaña **Descubrimiento**: se listan todos los dispositivos de cada niño supervisado. Cada dispositivo tiene:

- **Bloqueado**: el interruptor bloquea o desbloquea el dispositivo (su estado sigue a Family Link);
- **Tiempo de pantalla hoy**: minutos usados hoy (solo lectura).

## Escenas y paneles

- **Disparador «Bloqueo de un dispositivo cambiado»**: un dispositivo fue bloqueado o desbloqueado, desde Gladys o Family Link. Filtros: dispositivo, nuevo estado; variables: `state`, `device_name`, `child_name`. La primera lectura tras un arranque no dispara nada.
- **Acciones «Bloquear un dispositivo»**, **«Desbloquear un dispositivo»** (salida `done`) y **«Actualizar los dispositivos»** (salida `devices`).
- **Widget «Dispositivos de los niños»**: estado de bloqueo de cada dispositivo, con un botón de actualización.

## Ayuda

¿Una pregunta o un problema? Pregunte en el [foro de la comunidad Gladys](https://community.gladysassistant.com) o abra una incidencia en el [repositorio de GitHub](https://github.com/gboulvin/gladys-google-family-link/issues).
