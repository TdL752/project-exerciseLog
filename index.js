const express = require('express');
const app = express();
const cors = require('cors');
require('dotenv').config();
const bodyParser = require('body-parser');
var mongoose = require('mongoose');
mongoose.connect(process.env.MONGO_URI, { useNewUrlParser: true, useUnifiedTopology: true });
const Schema = mongoose.Schema;

const userSchema = new mongoose.Schema({
	username: { type: String }
});

const exerciseSchema = new mongoose.Schema({
	userId: { type: String, required: true },
	description: { type: String },
	duration: { type: Number },
	date: { type: Date }
});

const logSchema = new mongoose.Schema({
	username: { type: String },
	count: { type: Number },
	log: [{
		description: { type: String },
		duration: { type: Number },
		date: { type: Date }
	}]
});

const User = mongoose.model('User', userSchema);
const Exercise = mongoose.model('Exercise', exerciseSchema);
const Log = mongoose.model('Log', logSchema);


app.use(cors())
app.use(express.static('public'))
app.get('/', (req, res) => {
  res.sendFile(__dirname + '/views/index.html')
});

app.use(bodyParser.urlencoded({ extended: false }));
app.use(bodyParser.json());

const addUser = async function(username) {
	var newUser = new User({ username: username });

	var savedUser = await newUser.save();
	return savedUser;
};

app.post('/api/users', async function(req, res) {
	var username = req.body.username;

	try {
		const savedUserData = await addUser(username);
		res.json({
			username: savedUserData.username,
			_id: savedUserData._id
		});
	} catch (err) {
		console.log(err);
		res.status(500).json({ error: "Could not save user" });
	};
});

app.get('/api/users', async function(req, res) {
	try {
		var users = await User.find({});
		res.json(users);
	} catch (err) {
		console.log(err);
		res.status(500).json({ error: 'Could not retrieve users' });
	};
});

app.post('/api/users/:_id/exercises', async function(req, res) {
	const userId = req.params._id;
	const { description, duration, date } = req.body;

	if (!description || !duration) {
		return res.json({ error: 'Missing fields' });
	};

	const userDur = parseInt(duration);
	if (isNaN(userDur)) {
		return res.json({ error: 'Duration must be a number' });
	};

	let exerciseDate;
	if (date) {
		exerciseDate = new Date(date);
		if (exerciseDate.toString() === 'Invalid Date') {
			return res.json({ error: 'invalid date' });
		};
	} else {
		exerciseDate = new Date();
	};

	try {
		const user = await User.findById(userId);

		if (!user) {
			return res.status(404).json({ error: 'User not found' });
		};

		const newExercise = new Exercise({
			userId: userId,
			description: description,
			duration: userDur,
			date: exerciseDate
		});

		const savedExercise = await newExercise.save();

		res.json({
			_id: user._id,
			username: user.username,
			date: savedExercise.date.toDateString(),
			duration: savedExercise.duration,
			description: savedExercise.description
		});
	} catch (err) {
		console.log(err);
		res.status(500).json({ error: 'Could not add' });
	};
});

app.get('/api/users/:_id/logs', async function(req, res) {
	const { from, to, limit } = req.query;
	const userId = req.params._id;

	try {
		const user = await User.findById(userId);
		if (!user)  {
			return res.status(404).json({ error: 'User not found' });
		};

		let query = { userId: userId };
		if (from || to) {
			query.date = {};
			if (from) {
				query.date.$gte = new Date(from);
			};
			if (to) {
				query.date.$lte = new Date(to);
			};
		};
		
		let exercises = await Exercise.find(query)
			.limit(limit ? parseInt(limit) : 0)
			.exec();

		const log = exercises.map(ex => ({
			description:  ex.description,
			duration: ex.duration,
			date: ex.date.toDateString()
		}));

		res.json({
			_id: user._id,
			username: user.username,
			count: log.length,
			log: log
		});
	} catch (err) {
		console.log(err);
		res.status(500).json({ error: 'Could not retrieve log' });
	};
});



const listener = app.listen(process.env.PORT || 3000, () => {
  console.log('Your app is listening on port ' + listener.address().port)
})
