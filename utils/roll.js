const RollGame = require('../database/models/RollGame');
const RollSeed = require('../database/models/RollSeed');
const User = require('../database/models/User');

const rollCheckSendBetData = (data) => {
    if (!data) throw new Error('Something went wrong. Please try again.');
    if (!data.amount || isNaN(data.amount) || Math.floor(data.amount) <= 0)
        throw new Error('You’ve entered an invalid bet amount.');
    if (!data.multiplier || isNaN(data.multiplier) || Math.floor(data.multiplier) <= 100)
        throw new Error('Your entered bet multiplier is invalid.');
    if (Math.floor(data.amount) < Math.floor(process.env.ROLL_MIN_AMOUNT * 1000))
        throw new Error(`You can only bet a min amount of R$${parseFloat(process.env.ROLL_MIN_AMOUNT).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} per game.`);
};

const rollCheckSendBetUser = (data, user, userStats) => {
    if (!data || !user)
        throw new Error('Something went wrong. Please try again.');
    if (user.balance < Math.floor(data.amount))
        throw new Error('You don’t have enough balance for this action.');
    if (Math.floor(data.amount + userStats.bet) > Math.floor(process.env.ROLL_MAX_AMOUNT * 1000))
        throw new Error(`You can only bet a total max amount of R$${parseFloat(process.env.ROLL_MAX_AMOUNT).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} per game.`);
    if (Math.floor(data.amount * (data.multiplier / 100) + userStats.winnings) > Math.floor(process.env.ROLL_MAX_PROFIT * 1000))
        throw new Error(`You can only have a total max win amount of R$${parseFloat(process.env.ROLL_MAX_PROFIT).toFixed(2).replace(/\B(?=(\d{3})+(?!\d))/g, ',')} per game.`);
};

const rollCheckSendBetGame = (rollGame) => {
    if (!rollGame)
        throw new Error('Something went wrong. Please try again.');
    if (rollGame.state !== 'created')
        throw new Error('You need to wait for the next round before you can bet.');
};

const rollGetUserGameStats = async (user, rollBets) => {
    let stats = { bet: 0, winnings: 0 };
    if (!user) {
        user = await User.create({
            username: "UnknownUser",
            roblox: { id: null },
            avatar: "",
            rank: "guest",
            balance: 0
        });
    }
    for (const bet of rollBets) {
        if (!bet.user || !bet.user._id || !user._id) continue;
        if (bet.user._id.toString() === user._id.toString()) {
            stats.bet += Math.floor(bet.amount);
            stats.winnings += Math.floor(bet.amount * (bet.multiplier / 100));
        }
    }
    return stats;
};

const rollGenerateGame = async () => {
    try {
        let seedDatabase = await RollSeed.findOne({ state: 'created' }).sort({ _id: -1 }).lean();
        if (!seedDatabase) {
            seedDatabase = await RollSeed.create({
                seedServer: Math.random().toString(36).substring(2, 15),
                hash: Math.random().toString(36).substring(2, 15),
                state: 'created'
            });
        }
        const [rollGame] = await Promise.all([
            RollGame.create({
                fair: { seed: seedDatabase._id },
                state: 'created'
            }),
            RollSeed.findByIdAndUpdate(seedDatabase._id, { state: 'completed' })
        ]);
        const populatedGame = await rollGame.populate({ path: 'fair.seed', select: 'seedServer hash' });
        return populatedGame.toObject();
    } catch (err) {
        throw err;
    }
};

const rollGetOutcome = (combined) => {
    const mod = parseInt(100 / (0.05 * 100));
    if (rollIsHashDivisible(combined, mod)) return 100;
    const h = parseInt(combined.slice(0, 52 / 4), 16);
    const e = Math.pow(2, 52);
    return Math.floor((100 * e - h) / (e - h));
};

const rollIsHashDivisible = (combined, mod) => {
    let val = 0;
    const o = combined.length % 4;
    for (let i = o > 0 ? o - 4 : 0; i < combined.length; i += 4)
        val = ((val << 16) + parseInt(combined.substring(i, i + 4), 16)) % mod;
    return val === 0;
};

const rollSanitizeGame = (game) => {
    if (!game) return null;
    const sanitized = JSON.parse(JSON.stringify(game));
    if (sanitized.state !== 'rolling' && sanitized.state !== 'completed') {
        delete sanitized.outcome;
        delete sanitized.fair;
    }
    return sanitized;
};

const rollSanitizeBets = (bets) => {
    if (!Array.isArray(bets)) return [];
    return bets
        .filter(bet => bet && bet.user && bet.user._id)
        .map(bet => ({
            ...bet,
            user: {
                _id: bet.user._id,
                roblox: bet.user.roblox,
                username: bet.user.username,
                avatar: bet.user.avatar,
                rank: bet.user.rank,
                level: bet.user.level,
                rakeback: bet.user.rakeback?.name,
                stats: bet.user.stats,
                createdAt: bet.user.createdAt
            }
        }));
};

const rollSanitizeBet = (bet) => {
    if (!bet || !bet.user) return null;
    const sanitized = JSON.parse(JSON.stringify(bet));
    sanitized.user = {
        _id: sanitized.user._id,
        roblox: sanitized.user.roblox,
        username: sanitized.user.username,
        avatar: sanitized.user.avatar,
        rank: sanitized.user.rank,
        level: sanitized.user.level,
        rakeback: sanitized.user.rakeback?.name,
        stats: sanitized.user.stats,
        createdAt: sanitized.user.createdAt
    };
    return sanitized;
};

module.exports = {
    rollCheckSendBetData,
    rollCheckSendBetUser,
    rollCheckSendBetGame,
    rollGetUserGameStats,
    rollGenerateGame,
    rollGetOutcome,
    rollSanitizeGame,
    rollSanitizeBets,
    rollSanitizeBet
};
