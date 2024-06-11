const mongoose = require('mongoose');

const formSchema =new mongoose.Schema({

});
const FormModel = mongoose.model('form-model',formSchema);

module.exports = {
    FormModel
}