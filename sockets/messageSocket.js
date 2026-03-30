let messageController = require('../controllers/messages')

let emitToUser = function (io, userId, eventName, data) {
    io.to('user:' + userId).emit(eventName, data)
}

module.exports = {
    registerMessageSocket: function (io) {
        io.on('connection', function (socket) {
            let currentUserId = socket.userId
            socket.join('user:' + currentUserId)

            socket.on('message:send', async function (payload, acknowledge) {
                try {
                    if (!payload || typeof payload !== 'object') {
                        throw new Error('payload is required')
                    }
                    if (!payload.to || !payload.contentMessage) {
                        throw new Error('to and contentMessage are required')
                    }
                    let createdMessage = await messageController.createMessage(
                        currentUserId,
                        payload.to,
                        payload.contentMessage.type,
                        payload.contentMessage.content
                    )

                    socket.emit('message:sent', createdMessage)
                    emitToUser(io, String(payload.to), 'message:new', createdMessage)

                    if (typeof acknowledge === 'function') {
                        acknowledge({ ok: true, data: createdMessage })
                    }
                } catch (error) {
                    if (typeof acknowledge === 'function') {
                        acknowledge({ ok: false, message: error.message })
                    } else {
                        socket.emit('message:error', { message: error.message })
                    }
                }
            })

            socket.on('message:delivered', async function (payload, acknowledge) {
                try {
                    if (!payload || !payload.messageId) {
                        throw new Error('messageId is required')
                    }
                    let updatedMessage = await messageController.markDeliveredById(
                        payload.messageId,
                        currentUserId
                    )
                    emitToUser(io, String(updatedMessage.from), 'message:delivered', updatedMessage)
                    if (typeof acknowledge === 'function') {
                        acknowledge({ ok: true, data: updatedMessage })
                    }
                } catch (error) {
                    if (typeof acknowledge === 'function') {
                        acknowledge({ ok: false, message: error.message })
                    } else {
                        socket.emit('message:error', { message: error.message })
                    }
                }
            })

            socket.on('message:read', async function (payload, acknowledge) {
                try {
                    if (!payload || !payload.withUserId) {
                        throw new Error('withUserId is required')
                    }
                    let result = await messageController.markConversationRead(
                        currentUserId,
                        payload.withUserId
                    )
                    emitToUser(io, String(payload.withUserId), 'message:read', {
                        by: currentUserId,
                        withUserId: payload.withUserId,
                        matchedCount: result.matchedCount,
                        modifiedCount: result.modifiedCount
                    })
                    if (typeof acknowledge === 'function') {
                        acknowledge({ ok: true, data: result })
                    }
                } catch (error) {
                    if (typeof acknowledge === 'function') {
                        acknowledge({ ok: false, message: error.message })
                    } else {
                        socket.emit('message:error', { message: error.message })
                    }
                }
            })
        })
    }
}
