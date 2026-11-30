# Social del QAM: inventario y propuesta (29-nov-2026)

Estado: **propuesta, sin decidir**. Consulta de solo lectura a la interfaz de Steam por CDP; ninguna función se llamó.

## Ya construido (`social.ts`, `QamSocial.tsx`, `QamNotices.tsx`)
- Mi estado (en línea, ausente…), lista de amigos por grupos, chats recientes y no leídos, conversación en columna ancha.
- Grupos con salas de texto y de voz; barra de llamada fija.
- «Juntos» (solo con juego): quién juega a lo mismo, invitar a Remote Play Together, quitar invitado.
- Avisos de Steam: agrupados, abrir, quitar uno o todos.
- Marcado en el código como sin verificar [H]: estructura interna de grupos y salas, Remote Play, bandeja de avisos.

## Funciones que Steam expone y aún no se usan (existen; firma y efecto sin comprobar)
| Para | Funciones |
|---|---|
| Invitar al juego | `SteamClient.Friends.InviteUserToGame`, `InviteUserToCurrentGame`, `InviteUserToLobby` |
| Remote Play Together | `InviteUserToRemotePlayTogetherCurrentGame`, `ShowRemotePlayTogetherUI` |
| Ver transmisión | `FriendsUIFriendStore.InviteToWatch` |
| Con quién jugué | `SteamClient.Friends.GetCoplayData`, `Apps.GetFriendsWhoPlay` |
| Gestionar amigos | `AddFriend`, `RemoveFriend`, `BlockPlayer`, `SetPlayerNickname`, `GetPendingInviteCount` |
| Voz | `WebChat.SetPushToTalk…`, `Friends.RegisterForVoiceChatStatus` |

**No encontrado:** una función directa para **unirse** a la partida de un amigo. Hay que investigarlo.

## Propuesta de orden
1. Cabecera: yo y mi estado.
2. «Pendiente ahora»: mensajes sin leer, invitaciones a jugar, solicitudes de amistad, llamada. Solo si hay algo.
3. Con un juego abierto: tarjeta «Jugar juntos» arriba (ya no es una pestaña).
4. Tres pestañas en vez de cinco: **Amigos** · **Chats** (amigos y grupos) · **Avisos**.
5. En la conversación de un amigo: botones Invitar, Unirse (si se puede) y Llamar.

## Reglas para probar
Invitaciones, mensajes y llamadas llegan a personas reales: solo con un amigo que Carlos elija y que esté avisado. Nunca automatizar envíos. No guardar nombres ni mensajes en registros.

## Prioridad decidida por Carlos (29-nov)
Uso real: jugar Left 4 Dead con amigos y hacer llamadas en el grupo de Steam. Importa: gestionar la llamada, micrófono, volumen del juego frente al de la llamada, salir; chatear y mandar stickers. Lo social funciona «relativamente bien»; el chat aún no es como el de Steam.

### Voz: expuesto en `ChatStore.VoiceChat` (existe; efecto sin comprobar)
- Volumen: `Set/GetPerUserGainLevel` (por persona), `Set/GetVoiceOutputGain` (llamada), `Set/GetVoiceInputGain` (micro), `ConvertSliderToGainValue`.
- Micro y filtros: `ToggleMicMuting`, `SetUseNoiseCancellation`, `SetUseEchoCancellation`, `SetUseNoiseGateLevel`, pulsar para hablar, `SetSelectedMic`, `SetSelectedOutput`.
- Falta localizar: la lista de participantes y quién habla (mirar dentro de una llamada).
- Audio del sistema: PipeWire tiene canales «Game output» y «Voice output»; sin comprobar a cuál va cada cosa.

### Stickers
`ChatStore.m_EmoticonStore` (o `g_FriendsUIApp.m_EmoticonStore`): `RequestEmoticonList`, `GetStickerList`, recientes. Las listas están vacías hasta pedirlas.

### Orden de trabajo
1. Tarjeta de llamada: participantes y quién habla, volumen por persona, volumen de llamada y de juego, micro, salir.
2. Chat: stickers y emoticonos, imágenes, parecido al de Steam.
3. Invitar al juego desde la llamada o el chat.

### Probado con la cuenta de prueba de Carlos (29-nov)
- Carlos tiene una cuenta de prueba para mensajes y llamadas (el nombre no se anota aquí; se busca solo esa y se aborta si no es única).
- `chat.SendChatMessage('/sticker <nombre>')` envía un sticker: el mensaje queda como `[sticker type="<nombre>" limit="0"][/sticker]` sin error. Hoy QAM lo pinta como «🖼 Imagen».
- La lista llega tras `RequestEmoticonList()`: 20 stickers, 23 emoticonos, 2 efectos.
- Falta confirmar en la otra cuenta que se ve como sticker.

### Llamadas (29-nov): sin resolver, fuera de QAM
- No conectan ni desde QAM ni desde el QAM/chat original de Steam. Observado: saliente queda en «conectando» y se corta (13 s y 5 s); una entrante desde la cuenta de prueba no llegó a figurar en el cliente. Antes, con Clash apagado, tampoco. La VPN estuvo caída 11:39–11:41. Reintentar otro día antes de construir la tarjeta de llamada.
- Pendiente de revisar cuando funcionen: `BSelfHadPreviouslyJoinedOneOnOneChat` podría ocultar una entrante en `voiceState`.

### Chat: inspiración
A Carlos le gusta la interfaz nueva de chat de Steam: usarla de referencia para el chat de QAM.

### Efectos de sala (29-nov)
Enviar: `/roomeffect <snow|confetti|goldfetti|snowball|firework|balloons>`. Llega como `[roomeffect type="…" limit="0"]`. `chat.m_chatRoomEffects` los encola (`AddRoomEffect(tipo)`) y cada uno trae `render()`. Las llamadas se retoman cuando Carlos confirme que su otro PC las hace.
