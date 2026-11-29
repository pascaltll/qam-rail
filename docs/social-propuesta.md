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
