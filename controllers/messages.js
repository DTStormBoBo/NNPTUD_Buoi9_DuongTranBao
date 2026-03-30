let mongoose = require('mongoose')
let messageModel = require('../schemas/messages')
let userModel = require('../schemas/users')

let assertValidObjectId = function (id, fieldName) {
    if (!mongoose.Types.ObjectId.isValid(id)) {
        throw new Error(fieldName + ' is not a valid ObjectId')
    }
}

let assertUserExists = async function (userId, fieldName) {
    let getUser = await userModel.findOne({ _id: userId, isDeleted: false })
    if (!getUser) {
        throw new Error(fieldName + ' does not exist')
    }
}

module.exports = {
    createMessage: async function (from, to, contentType, content) {
        assertValidObjectId(from, 'from')
        assertValidObjectId(to, 'to')
        if (!contentType || !['text', 'file'].includes(contentType)) {
            throw new Error('contentMessage.type must be text or file')
        }
        if (!content || String(content).trim().length === 0) {
            throw new Error('contentMessage.content is required')
        }
        await assertUserExists(from, 'from')
        await assertUserExists(to, 'to')

        let newMessage = new messageModel({
            from: from,
            to: to,
            contentMessage: {
                type: contentType,
                content: content
            },
            status: 'sent'
        })
        await newMessage.save()
        return await messageModel
            .findById(newMessage._id)
            .populate({ path: 'from', select: 'username fullName avatarUrl' })
            .populate({ path: 'to', select: 'username fullName avatarUrl' })
    },
    sendMessage: async function (from, to, content, fileUrl) {
        let contentType = fileUrl ? 'file' : 'text'
        let contentValue = fileUrl ? fileUrl : content
        return await this.createMessage(from, to, contentType, contentValue)
    },
    getConversationDetail: async function (currentUserId, userId) {
        assertValidObjectId(currentUserId, 'currentUserId')
        assertValidObjectId(userId, 'userId')
        await assertUserExists(userId, 'userId')

        let query = {
            $or: [
                { from: currentUserId, to: userId },
                { from: userId, to: currentUserId }
            ]
        }
        let items = await messageModel
            .find(query)
            .sort({ createdAt: 1 })
            .populate({ path: 'from', select: 'username fullName avatarUrl' })
            .populate({ path: 'to', select: 'username fullName avatarUrl' })
        return items
    },
    getConversationPaged: async function (userA, userB, page, limit) {
        assertValidObjectId(userA, 'userA')
        assertValidObjectId(userB, 'userB')
        await assertUserExists(userB, 'userB')

        let skip = (page - 1) * limit
        let query = {
            $or: [
                { from: userA, to: userB },
                { from: userB, to: userA }
            ]
        }
        let total = await messageModel.countDocuments(query)
        let items = await messageModel
            .find(query)
            .sort({ createdAt: -1 })
            .skip(skip)
            .limit(limit)
            .populate({ path: 'from', select: 'username fullName avatarUrl' })
            .populate({ path: 'to', select: 'username fullName avatarUrl' })

        return {
            page: page,
            limit: limit,
            total: total,
            totalPages: Math.ceil(total / limit),
            items: items
        }
    },
    getInboxLastMessages: async function (currentUserId) {
        assertValidObjectId(currentUserId, 'currentUserId')
        let currentObjectId = new mongoose.Types.ObjectId(currentUserId)
        let inbox = await messageModel.aggregate([
            {
                $match: {
                    $or: [
                        { from: currentObjectId },
                        { to: currentObjectId }
                    ]
                }
            },
            {
                $addFields: {
                    partnerId: {
                        $cond: [
                            { $eq: ['$from', currentObjectId] },
                            '$to',
                            '$from'
                        ]
                    }
                }
            },
            { $sort: { createdAt: -1 } },
            {
                $group: {
                    _id: '$partnerId',
                    lastMessage: { $first: '$$ROOT' }
                }
            },
            {
                $lookup: {
                    from: 'users',
                    localField: '_id',
                    foreignField: '_id',
                    as: 'partner'
                }
            },
            { $unwind: '$partner' },
            {
                $project: {
                    _id: 0,
                    partner: {
                        _id: '$partner._id',
                        username: '$partner.username',
                        fullName: '$partner.fullName',
                        avatarUrl: '$partner.avatarUrl'
                    },
                    lastMessage: {
                        _id: '$lastMessage._id',
                        from: '$lastMessage.from',
                        to: '$lastMessage.to',
                        contentMessage: '$lastMessage.contentMessage',
                        status: '$lastMessage.status',
                        createdAt: '$lastMessage.createdAt',
                        updatedAt: '$lastMessage.updatedAt'
                    }
                }
            },
            { $sort: { 'lastMessage.createdAt': -1 } }
        ])
        return inbox
    },
    markDeliveredById: async function (messageId, currentUserId) {
        assertValidObjectId(messageId, 'messageId')
        assertValidObjectId(currentUserId, 'currentUserId')
        let updatedMessage = await messageModel.findOneAndUpdate(
            {
                _id: messageId,
                to: currentUserId,
                status: { $in: ['sent'] }
            },
            { status: 'delivered' },
            { new: true }
        )
        if (!updatedMessage) {
            throw new Error('message not found or cannot mark delivered')
        }
        return updatedMessage
    },
    markConversationRead: async function (readerId, withUserId) {
        assertValidObjectId(readerId, 'readerId')
        assertValidObjectId(withUserId, 'withUserId')
        let result = await messageModel.updateMany(
            {
                from: withUserId,
                to: readerId,
                status: { $in: ['sent', 'delivered'] }
            },
            { status: 'read' }
        )
        return {
            matchedCount: result.matchedCount,
            modifiedCount: result.modifiedCount
        }
    }
}
