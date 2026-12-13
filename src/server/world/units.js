// What's out in the city: a rig (a person's or a bot's) and a sentry, each a class whose constructor sets every field
// it will ever have. V8 then gives every rig one hidden class (and every sentry another), and the world step's reads
// of x, hp, state... are straight loads. A field first set somewhere else instead still works but is slow: a rig used
// to grow ~65 fields on its first deploy and went over V8's limit into a hash table, and the sentries, growing theirs
// in whatever order their fights went, had a class each. test/shapes.test.js plays a while and names any such field.
//
// undefined below: not set yet (the code reads these with ||, ??, or checks before use, as it always did); a value:
// what the rig or sentry starts with.

export class Rig {
  // color, build, side: picked by the caller (so the seeded draws stay in the order they always were); brain: a
  // bot's starting mind ({ backAt, likes, modLikes }), or null for a person
  constructor(id, name, bot, color, kit, build, side, brain) {
    // who
    this.id = id; this.name = name; this.bot = bot; this.color = color;
    this.anon = undefined;   // the phone's anonymous id (room.js)
    this.team = undefined;   // the crew it flies with (0 or a crew number)
    this.have = undefined;   // the archive of relics its phone has
    // body, aim and the crowd
    this.state = 'spec'; this.endT = -1e9; this.launch = undefined; this.later = undefined;   // (loadout picks made in the field: applied at the next deploy)
    this.x = 0; this.y = 0; this.dx = 0; this.dy = 0; this.lx = undefined; this.ly = undefined; this.sdx = undefined; this.sdy = undefined;
    this.aim = 0; this.aimA = null; this.aimT = undefined; this.face = undefined; this.lock = undefined; this.trig = false; this.pull = false;
    this.col = undefined; this._i = undefined;   // its physics body; its index in the step's rig list
    this.want = undefined; this.filter = undefined; this.navGoal = undefined; this.avoid = undefined; this.corner = undefined; this.cornerFor = undefined;   // (crowd.js)
    // loadout, and the stats cached off it (helpers.js)
    this.kit = kit; this.modPick = null; this.build = build; this.side = side; this.tiers = undefined; this.plate = undefined; this.bench = undefined; this.perks = undefined;
    this.rigMods = undefined; this.rigModFx = undefined; this.carry = undefined; this.carryTiers = undefined;
    this.job = undefined; this.jobPick = undefined; this.jobDone = undefined; this.jobPaid = undefined;
    this._wKey = undefined; this._wFp = undefined; this._w = undefined; this._msFp = undefined; this._msKey = undefined; this._ms = undefined; this._gun = undefined;
    this.magOf = undefined; this.ammo = undefined; this.reloadT = undefined; this.shotT = undefined;
    this.cool = 0; this.acq = 0; this.recoilN = undefined; this.fired = undefined; this.stimT = undefined; this.stimCd = undefined; this.holding = undefined;
    // fighting
    this.hp = 100; this.ar = 0; this.tgt = null; this.foe = undefined; this.rival = undefined;
    this.hurtT = -9; this.hitT = -9; this.lastHurtBy = undefined; this.hitBy = undefined; this.killer = undefined; this.killerId = undefined; this.kills = 0;
    // the run: loot, the bag, the bank, its log
    this.relics = []; this.mats = []; this.salvage = 0; this.cores = undefined; this.ext = undefined; this.offer = undefined; this.bounty = undefined; this.wreckTag = 0;   // (wreckTag: which kept wreck on the ground is this person's)
    this.banked = undefined; this.bankedCores = undefined; this.bankedRelics = undefined; this.bankedMats = undefined; this.sentriesDowned = undefined; this.wardensDowned = undefined;
    this.crateT = undefined; this.cargo = undefined; this.cWard = undefined; this.log = undefined; this.day = undefined;
    this.fullT = undefined; this.cleanT = undefined;   // (when it was last told its bag's full / not with a rig down)
    // contracts (contracts.js)
    this.cmet = undefined; this.cprog = undefined; this.cheld = undefined; this.cp = undefined; this.cn = undefined;
    this.cT = undefined; this.cpd = undefined; this.cpc = undefined; this.cStart = undefined; this.cFor = undefined; this.cHead = undefined; this.cRun = undefined; this.cShoot = null; this.tagKills = 0;
    // a bot's mind (a person's stay undefined)
    this.strafe = brain ? 1 : undefined; this.think = brain ? 0 : undefined; this.backAt = brain ? brain.backAt : undefined; this.head = brain ? true : undefined;
    this.likes = brain ? brain.likes : undefined; this.modLikes = brain ? brain.modLikes : undefined;
    this.style = undefined; this.born = undefined; this.st = undefined; this.greed = undefined; this.life = undefined; this.react = undefined; this.mem = undefined;
    this.calm = undefined; this.calm0 = undefined; this.calmAt = undefined; this.calmBy = undefined; this.calmProg = undefined;
    this.steerI = undefined; this.drift = undefined; this.actT = undefined; this.act = undefined; this.pad = undefined; this.hot = undefined; this.fleeTo = undefined;
    this.seen = undefined; this.hold = undefined; this.holdAt = undefined; this.cover = undefined; this.camp = undefined; this.roam = undefined; this.ahead = undefined;
    this.goal = undefined; this.goalT = undefined; this.path = undefined; this.navProg = undefined; this.pathGoal = undefined; this.pathT = undefined; this.progT = undefined;
    this.best = undefined; this.ownPathT = undefined; this.glanceA = undefined; this.glanceT = undefined; this.vis = undefined; this.chase = undefined; this.streak = undefined;
    this.flipT = undefined; this.ignore = undefined; this.fled = undefined; this.shun = undefined; this.shunT = undefined;
  }
}

export class Sentry {
  // cfg: its kind's numbers (or the Warden's); at: where it stands; flank, aim: drawn by the caller, in that order
  constructor(id, elite, kind, name, at, post, cfg, flank, aim) {
    // who
    this.id = id; this.sentry = true; this.bot = true; this.elite = elite; this.kind = kind; this.name = name;
    // body, movement and the crowd
    this.state = 'in'; this.x = at.x; this.y = at.y; this.lx = at.x; this.ly = at.y; this.dx = 0; this.dy = 0; this.mx = undefined; this.my = undefined;
    this.aim = aim; this.col = undefined; this.dropped = undefined;
    this.want = undefined; this.avoid = undefined; this.corner = undefined; this.crowdT = undefined; this.navGoal = undefined; this.navProg = undefined;   // (crowd.js)
    this.goal = null; this.goalT = 0; this.path = null; this.pathGoal = undefined; this.pathT = undefined; this.progT = undefined; this.best = undefined; this.ownPathT = undefined;
    // its post and its rounds
    this.home = { x: at.x, y: at.y }; this.post = post; this.pack = undefined; this.round = undefined; this.waitT = undefined; this.lookA = undefined;
    this.strafe = 1; this.strafeT = undefined; this.flank = flank; this.patT = undefined; this.patN = undefined; this.awake = false; this.think = 0; this.until = undefined;
    // fighting
    this.hp = cfg.hp; this.hpMax = cfg.hp; this.ar = 0; this.kit = { weapon: '', armor: '', gadget: '' }; this.W = cfg.W;
    this.cool = 0; this.acq = 0; this.tgt = null; this.alert = null; this.seen = undefined; this.spotted = undefined; this.lift = undefined; this.raid = undefined; this.act = undefined;
    this.hurtT = -9; this.hitT = -9; this.lastHurtBy = null; this.kills = 0; this.bounty = 0; this.deadT = 0;
    this.magOf = undefined; this.ammo = undefined; this.reloadT = undefined; this.shotT = undefined; this.fired = undefined; this.recoilN = undefined;
    // squads (squad.js)
    this.role = undefined; this.squad = undefined; this.rallyT = -9; this.called = undefined;
    // each kind's moves: charges, lobs, flares, pounces, bursts, slams
    this.chargeT = 0; this.chargeS = undefined; this.lobT = 0; this.lobAt = undefined; this.salvo = undefined; this.turn = undefined;
    this.flareHurt = undefined; this.flareT = undefined; this.pounceT = undefined; this.burstN = undefined; this.bursts = undefined;
    this.lungeN = undefined; this.lungeX = undefined; this.lungeY = undefined; this.shiftT = undefined; this.slamT = undefined; this.holdT = undefined; this.phase = undefined;
  }
}
