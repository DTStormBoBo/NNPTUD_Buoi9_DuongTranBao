let mongoose = require('mongoose')

let messageContentSchema = mongoose.Schema({
    type: {
        type: String,
        enum: ['text', 'file'],
        required: true
    },
    content: {
        type: String,
        required: true
    }
}, { _id: false })

let messageSchema = mongoose.Schema({
    from: {
        type: mongoose.Types.ObjectId,
        ref: 'user',
        required: true,
        index: true
    },
    to: {
        type: mongoose.Types.ObjectId,
        ref: 'user',
        required: true,
        index: true
    },
    contentMessage: {
        type: messageContentSchema,
        required: true
    },
    status: {
        type: String,
        enum: ['sent', 'delivered', 'read'],
        default: 'sent',
        index: true
    }
}, {
    timestamps: true
})

messageSchema.index({ from: 1, to: 1, createdAt: -1 })
messageSchema.index({ to: 1, from: 1, createdAt: -1 })

module.exports = mongoose.model('message', messageSchema)
