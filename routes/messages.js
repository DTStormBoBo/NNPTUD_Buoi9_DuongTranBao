var express = require('express')
var router = express.Router()
let { checkLogin } = require('../utils/authHandler')
let messageController = require('../controllers/messages')
let { uploadMessageFile } = require('../utils/uploadHandler')

router.get('/', checkLogin, async function (req, res, next) {
    try {
        let result = await messageController.getInboxLastMessages(req.userId)
        res.send(result)
    } catch (error) {
        res.status(400).send({ message: error.message })
    }
})

router.get('/:userID', checkLogin, async function (req, res, next) {
    try {
        let result = await messageController.getConversationDetail(
            req.userId,
            req.params.userID
        )
        res.send(result)
    } catch (error) {
        res.status(400).send({ message: error.message })
    }
})

router.post('/', checkLogin, uploadMessageFile.single('file'), async function (req, res, next) {
    try {
        let to = req.body.to
        let content = req.body.content
        let fileUrl = ''
        if (req.file) {
            fileUrl = req.protocol + '://' + req.get('host') + '/upload/' + req.file.filename
        }
        let result = await messageController.sendMessage(
            req.userId,
            to,
            content,
            fileUrl
        )
        res.send(result)
    } catch (error) {
        res.status(400).send({ message: error.message })
    }
})

module.exports = router
