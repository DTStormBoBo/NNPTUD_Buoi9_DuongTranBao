let jwt = require('jsonwebtoken')

let extractTokenFromCookie = function (cookieHeader) {
    if (!cookieHeader) {
        return ''
    }
    let cookieItems = cookieHeader.split(';')
    let tokenItem = cookieItems.find(function (item) {
        return item.trim().startsWith('token=')
    })
    if (!tokenItem) {
        return ''
    }
    return tokenItem.split('=').slice(1).join('=').trim()
}

let extractToken = function (socket) {
    if (socket.handshake && socket.handshake.auth && socket.handshake.auth.token) {
        return socket.handshake.auth.token
    }
    if (socket.handshake && socket.handshake.headers && socket.handshake.headers.authorization) {
        let authorization = socket.handshake.headers.authorization
        if (authorization.startsWith('Bearer ')) {
            return authorization.split(' ')[1]
        }
    }
    if (socket.handshake && socket.handshake.headers && socket.handshake.headers.cookie) {
        return extractTokenFromCookie(socket.handshake.headers.cookie)
    }
    return ''
}

module.exports = {
    socketAuthMiddleware: function (socket, next) {
        try {
            let token = extractToken(socket)
            if (!token) {
                return next(new Error('unauthorized: missing token'))
            }
            let result = jwt.verify(token, 'HUTECH')
            if (result.exp <= Date.now()) {
                return next(new Error('unauthorized: token expired'))
            }
            socket.userId = String(result.id)
            next()
        } catch (error) {
            next(new Error('unauthorized: invalid token'))
        }
    }
}
