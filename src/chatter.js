// Everything said on the radio. It is only ever read, so lines are short.
// One entry = one conversation: "who: text | who: text". Everyone in it has to be up there for it to be picked.
// Ours:   O Sable, the AWACS   R Rook   J Juno   B Brick   w, v two different wingmen, whoever is free   T the transport   P someone on the ground on our side
// Theirs: E, F two different fighters   C Orchard Control   G gunners on the ground   S a ship   H a bomber crew   K a truck driver   A the radar plane   N an ace   M Magpie   L Leviathan
// {E} {F} {w} {v} = call sign, {jet} = your aircraft, {n} = how many you have shot down, {foe} = the kind of aircraft
const T = {
  // ---------------------------------------------------------------- the start of a sortie
  open_dogfight: `
O: Halcyon, Sable. Bandits ahead, all fighters. Cleared to engage. | J: Finally. I was getting bored of the scenery.
O: Enemy fighters in your area. Clear the sky. | R: Rook copies. | B: Brick copies. Juno's already gone, isn't she? | J: Juno copies.
O: Radar shows a fighter sweep, coming straight at you. | w: They want a fight. | v: Then let's not be rude.
C: All Orchard flights, hostile squadron inbound. | E: How many? | C: Four. | E: Only four?
O: Halcyon, you have the only friendly aircraft for a hundred miles. | B: No pressure, then.`,
  open_armour: `
O: Tank column on the move. Break it up before it gets dug in. | B: Tanks? Oh, this is my kind of morning.
O: Armour on the ground, fighters on top. Your call which goes first. | R: The fighters. | B: The tanks! | J: Comet decides, children.
G: Column, keep your spacing. Watch the sky. | O: Halcyon, they're spread out. Pick a tank and commit.
O: They're crossing open ground. You won't get a better chance. | w: Rolling in behind you, Comet.`,
  open_defences: `
O: Missile sites are active. Radars first and the rest go blind. | R: Understood. Low and fast. | J: I only know one of those words.
O: Launchers and radars, dug in all over. Expect a warm welcome. | B: I'll bring dessert.
G: Radar contact. Four aircraft. | C: Battery, hold until they're close. | G: Holding.
O: Nobody else can fly here until those launchers are gone. | w: Then let's go knock.`,
  open_convoy: `
O: Frigates in the water. Sink them. | B: I hate water. | J: You say that every time. | B: I hate it every time.
O: Warships ahead, with air cover. Mind their guns. | R: Come in low. They can't see through the waves.
S: Lookout reports aircraft, low on the horizon. | C: Ships, you are free to fire.
O: Those ships are carrying the shells for the whole front. | w: Were carrying.`,
  open_bombers: `
O: Bombers inbound. Don't let them through. | J: Big, slow and expensive. My favourite.
O: Heavy bombers, straight for the town. You're all that's in the way. | R: That will do.
H: Bomb bay checked. Target in range soon. | E: We'll keep them off you. | H: You'd better.
P: Sable, this is the town. We can hear engines. Is that you? | O: Stay in your shelters. Halcyon is on the way.`,
  open_ace: `
O: Be careful. One of them has a lot of kills painted on the nose. | J: So does Comet.
O: Somebody good is out here today. Don't fight on their terms. | R: Nobody splits up. | J: He means me.
C: The boss sent someone special for Halcyon. | E: About time. We get to watch.
O: That's one of Orchard's aces. Escorts first, or they'll all be on your tail. | w: Copy. Clearing the small ones.`,
  open_hold: `
O: Reinforcements are on the way. Just stay alive until they arrive. | B: That's my plan every day.
O: They're sending everything. Hold the line, Halcyon. | R: We hold. | J: We hold! | B: We hold. Can we also complain?
C: Send the first group. Then the next. Keep sending. | E: How long? | C: Until they stop flying.
O: You can't win this one. You can only outlast it. | w: Outlasting is a kind of winning.`,
  open_trucks: `
O: Fuel trucks, making a run for the border. Burn them. | B: I'll bring the matches.
K: Convoy, foot down. Don't stop for anything. | K: And if they come? | K: Especially not then.
O: Every truck that crosses keeps ten fighters in the air. | w: Then none cross.
O: They're fast, and there are guns between the trucks. | J: Fast? I passed a goose on the way here that was faster.`,
  open_escort: `
T: Pelican to Halcyon. Heavy, slow and very glad to see you. | O: Stay close to Pelican. Nobody touches that aircraft.
T: Pelican here. Five drops, then home. Please keep the rude people away. | J: Leave the rude people to us.
C: Priority target is the cargo plane. Ignore the escort. | R: They're going for Pelican. | O: Hit them, and they'll have to deal with you.
T: Is it always this loud out here? | B: This is the quiet part, Pelican.`,
  open_intercept: `
O: Cruise missiles, launched at the town. Shoot them down on the way. | w: How many? | O: More than I'd like.
P: The sirens are on. Please tell me someone is up there. | O: Halcyon is up there.
C: First salvo is away. | E: Do we stay? | C: Stay. Keep their fighters busy.
O: They fly low and straight and they don't look back. Go and meet them. | J: Missiles that can't dodge? Yes please.`,
  open_raid: `
O: They're still on the ground. Hit them before they get their boots on. | B: I love catching people at breakfast.
G: Airfield to Control, aircraft inbound! Whose are they? | C: Not ours! Get those jets up!
O: Parked fighters, full tanks. It won't stay this easy. | R: Then we don't waste it.
G: Pilots to your aircraft! Move, move! | w: They've seen us.`,
  open_chase: `
O: Big radar plane, running for home. Without it, Orchard flies blind. | R: Full power. Go.
A: Control, we have company. Where is our escort? | C: On your wing. Just keep flying.
O: It's faster than it looks. Don't let it settle. | J: Nobody outruns Comet. I've tried.`,
  // ---------------------------------------------------------------- shooting things down
  kill: `
O: Splash one.
O: Good kill, Comet.
O: That's {n}. Keep going.
O: One less. Next.
w: Nice shot, Comet!
w: Got them! Clean hit!
J: Save some for me!
J: Okay, that was pretty. | B: You never say that about mine.
J: I had that one lined up! | R: No, you didn't.
B: Down they go!
B: Somebody's having a bad day.
R: Good. Next one.
R: Clean. Don't admire it.
E: I'm hit! I'm hit!
E: Fire, fire! I'm getting out!
E: Controls are gone! Ejecting!
E: Not like this...
E: Tell them it was engine trouble!
E: Where did that come from?
E: They're behind me! Get them off! Get them...
F: {E} is down! | C: Say again? | F: {E} is gone!
F: They got {E}! | C: Close the gap. Keep fighting.
F: Did {E} get out? | C: I see a parachute.
C: {E}, respond. {E}? | F: Stop calling. I watched it happen.
E: That {jet}... who is flying that thing?
F: Watch the {jet}! It just took {E}!
C: We lost another {foe}. | F: We noticed!`,
  streak: `
O: That's {n} now. Comet is on a roll. | J: Somebody take away their keys!
F: They're picking us off! | C: Stay calm. | F: You come up here and stay calm!
J: How are you doing that? | R: Practice. You should try it.
F: It's one jet! How is it one jet?
B: Did anyone see that? Tell me someone saw that!
C: Who is that pilot? | F: Halcyon lead. They call them Comet.
F: Break off, break off! That thing is a monster!
O: I'm running out of dots to track, Comet. Don't stop.
F: I want to go home. | C: Hold your position. | F: I want to go home!
w: I've stopped counting. | J: I haven't. I'm furious.`,
  killground: `
O: Target destroyed.
O: Good hit on the ground target.
B: Oh, that's a big fire. | R: Don't fly through it.
B: Boom! Did you feel that? I felt that!
B: That's how you park a tank. | J: That's not parked. That's everywhere.
G: We've lost another one! Where are our fighters?
G: Direct hit on the next position! Get down!
G: Leave it! Leave the gun, just run!
G: They came out of nowhere!
w: Right on the nose, Comet.
G: Control, we are taking losses here! | C: So is everyone. Keep firing.
C: Ground units, report. Ground units?`,
  killsam: `
O: Launcher down. You can breathe a little.
O: One less missile site. Good work.
G: The launcher is gone! We have nothing left to fire!
R: That was the one watching us. Good.
J: They won't be locking anyone now.
G: Battery to Control, we're out of the fight.`,
  killship: `
O: Ship is going down. Good hit.
S: We're taking on water! All hands, abandon ship!
S: Engine room is flooding! | S: Then get out of it!
B: She's sinking. I almost feel bad. Almost.
S: Fires on deck! We can't hold her!
C: Frigate, your signal is breaking up. Frigate?`,
  killbig: `
O: Heavy aircraft down! That's a lot of bombs that won't fall.
H: Engine two is out! Engine three is out! We can't hold her!
H: Everybody out! Get to the hatch!
F: The bomber is down! | C: Then protect the ones that are left!
J: That's a big one! | B: That's a very big one.
P: We saw it from the street. The whole street is cheering.`,
  killace: `
O: The ace is down! Comet, that was incredible.
N: Well flown... whoever you are. | O: Target down.
N: So that's what losing feels like.
F: They got our best pilot! | C: That's not possible. | F: Look out of a window!
J: You just beat THEIR one! | R: Breathe, Juno.`,
  killcruise: `
O: One missile down.
O: Good intercept. Next one.
w: That one's not getting anywhere.
J: Splash! It didn't even dodge!
P: We heard a bang, far away. Was that good? | O: That was very good.
C: Losing missiles before the target. | E: It's Halcyon. They're fast!`,
  killpark: `
O: One less to worry about.
B: That one's never leaving the ground.
G: They're hitting the flight line!
G: That was my jet! | G: That was everyone's jet!
J: Is it cheating if they're parked? | R: No.
C: Get anything that still flies into the air!`,
  killtruck: `
O: Truck destroyed.
B: Look at it burn!
K: They hit the one behind us! Faster!
K: I'm driving a bomb. I'm literally driving a bomb!
K: Don't look back. Just drive.
w: One less tank of fuel for Orchard.`,
  wing: `
w: Got one!
w: Splash one! That's mine!
w: Target down. Looking for another.
J: Did you see that? Please say you saw that! | R: We saw it.
J: That's one for me! | B: I'm writing it down.
B: Got one! Dinner's on you, Juno! | J: That was never the deal!
R: One down.
R: Target destroyed. Staying on you, Comet.
O: Good kill, {w}.
O: {w} takes one down. Nice teamwork.
w: That's for my last paint job.
E: The wingmen are just as bad!
w: One less on your tail, Comet.`,
  // ---------------------------------------------------------------- danger
  missile: `
O: Missile! Break, break!
O: Missile on you, Comet! Turn hard!
O: Missile in the air! Flares, now!
O: They've launched! Evade!
w: Comet, missile behind you!
w: Break, Comet! Break!
R: Missile. Turn into it.
J: Missile, missile! Move!
B: Get out of there, Comet!
E: Missile away!
E: Locked on. Goodbye, Comet.
E: Got them in my sights. Fire!
O: Incoming! Break right, break right!`,
  sam: `
O: Missile launch, from the ground!
O: Ground launch! Get low!
O: The site has fired! Break!
w: SAM launch! Watch it, Comet!
R: Missile from below. Turn hard.
G: Missile away! Track it, track it!
G: Fire! Bring that {jet} down!
G: We have a lock. Launching!`,
  dodge: `
O: You shook it. Nice flying.
w: It missed! Good turn!
E: Missed? How did that miss?
E: That was a perfect shot!
J: Oh, that was close. That was so close.
R: Good. Now turn back on them.
B: My heart stopped and I'm not even in your jet.
C: Did you hit? | E: Negative. They just... turned.
G: It lost them! Reload, reload!`,
  flared: `
O: Flares worked. You're clear.
E: They fooled the missile!
w: It went for the flares! | v: Best money we ever spent.
E: Cheap trick! | J: Worked, though!
R: Good timing.
B: Pretty lights. Very useful lights.`,
  drew: `
w: I've got its attention! Go, Comet!
w: Come on, follow me instead!
w: That one's chasing me now! | O: Shake it off, {w}!
R: I have it. Keep flying.`,
  hit: `
O: Comet, you're hit!
w: You're smoking, Comet! Are you okay?
R: Comet, move. Don't sit there.
J: They hit Comet! Oh, they're going to regret that.
B: Hang on, Comet!
E: I hit them! I actually hit them!
E: Got a piece of them!
E: Hits on the {jet}! Finish it!
G: We hit something! Keep firing!
C: Halcyon lead is damaged. Press the attack.`,
  low: `
O: Comet, your hull is failing! Pull back!
O: You can't take another one, Comet! Get clear!
R: Comet, break off. That's not advice.
J: Comet, please. Get out of there.
B: You're falling apart, Comet! I can see daylight through you!
E: They're nearly done! One more hit!
w: Cover Comet! Everyone, cover Comet!`,
  again: `
O: Comet? Comet! | w: They're still flying. I don't believe it. | O: Neither do I. Carry on.
E: I shot them down. I saw it! | C: Then explain what I'm looking at.
J: Comet's back! Comet's back! | R: Never left.`,
  stall: `
O: You're stalling! Nose down, full power!
O: Speed, Comet! You're falling!
R: Nose down. Let it fall, then fly.
w: You're too slow, Comet! Drop the nose!`,
  bump: `
J: Did you just hit something? | B: Something hit Comet.
R: Mind the ground. It's undefeated.
O: Comet, that was not in the flight plan.
B: You're meant to fly over it, Comet!`,
  evade: `
E: Flares, flares! Ha! Missed me!
E: That was too close!
E: Not today, Comet!
O: They dropped flares. Get in closer.
R: From behind and close. Then they can't shake it.
E: It's gone. I shook it. I shook it!
J: Oh, come on! That was a good missile!`,
  miss: `
O: Missed. Try again.
E: Was that meant for me?
R: Wait for the angle.
J: It's all right. I miss all the time. | R: She does.
B: The missile had other plans.`,
  special: `
w: Special away! Watch this!
O: Good launch. Tracking.
J: Ooh, the expensive ones!
C: Multiple missiles in the air! Scatter!
E: They've launched again! Spread out!
B: Can I have some of those?`,
  bomb: `
B: Bomb away! Oh, I love this part.
O: Bomb released. Get clear of the blast.
G: Bomb! Take cover!
R: Good drop. Now climb.`,
  far: `
O: Fox three, long shot. Tracking.
w: Fox three! It has a long way to go.
R: You can't even see them from here, Comet.
C: Missiles from extreme range! Where are they?
E: Launch warning! I don't see anyone! | F: They're not close enough to see!
J: Did you just shoot at a dot? | B: A very unlucky dot.`,
  rail: `
J: What was that? The sky just split in half!
B: That went through them. Actually through them.
O: Slug away. No tracking needed.
E: It hit before I heard it!
C: They have a railgun on a fighter. Who signed off on that?
R: Straight line, straight answer.`,
  longshot: `
O: Splash one, at long range. Beautiful.
J: From over there? You hit them from over there?
F: They're picking us off from outside our radar!
R: Clean kill. They never saw you.
C: Close the distance! We're losing people from out there!`,
  closekill: `
B: You could have reached out and touched that one!
J: Comet, that was much too close!
E: They're right on top of us!
R: Close work. Watch the debris.
O: Kill confirmed. Comet, you have bits of it in your intake.`,
  mig31: `
O: Fast contact, long way out. That's a Foxhound.
O: Foxhound on the scope. It will shoot from very far away.
R: Foxhound. It won't dogfight you, it'll run. Chase it down.
J: Something fast is out there, and it's already locked on!
C: Interceptor, stay out of their reach and keep firing.`,
  rocket: `
B: Rockets! All the rockets!
G: Rockets! Get down!
J: That looked like a firework shop.`,
  laser: `
J: Is that a laser? Why don't I have a laser?
E: What is that light? What is that light?!
O: Beam is on target.
B: The future is terrifying. I like it.`,
  // ---------------------------------------------------------------- orders
  order_attack: `
R: On your target.
J: Your target? Your target is my target.
B: All of us on one? Poor thing.
w: Following your lead. Engaging.
w: Copy, going in with you.`,
  order_split: `
J: Off the leash! Finally!
R: Choosing my own. Copy.
B: I'm taking something big. On the ground. With wheels.
w: Breaking off. Good hunting, everyone. | v: See you at the bar.`,
  order_cover: `
R: I have your back.
w: Covering you, Comet.
B: Nobody gets past me. I'm very wide.
J: Bodyguard duty. Got it. | R: Watch, don't chase.`,
  order_form: `
R: Forming up.
J: Aw. Coming back.
w: On your wing, Comet.
B: Coming in. Mind the paint.`,
  // ---------------------------------------------------------------- how the sortie is going
  wave: `
O: More contacts. Second group, coming in.
O: New group on radar. It's not over.
C: Next group, you're up. | E: We heard what happened to the last one. | C: You're up!
O: Reinforcements for the other side. Sorry, Halcyon. | B: Don't be sorry. Be wrong.
J: More of them? | R: More of them. | J: Great!`,
  lastwave: `
O: Last group. Finish it, Halcyon.
O: That's everything they have left. | R: Then let's take it.
C: This is our last group. Make it count. | E: No pressure.
w: Last ones. Don't get sloppy. | v: Look who's talking.`,
  time: `
O: Thirty seconds, Halcyon!
O: Half a minute left! Whatever you're doing, do it faster!
O: Thirty seconds! They're almost clear!`,
  win: `
O: That's all of them. Skies are clear. | J: Home? | R: Home. | B: Food?
O: Area is clear. Good work, Halcyon. | w: Not a scratch on me. | v: I can see scratches on you.
O: Mission complete. Come home. | J: Comet, you're buying. | B: Comet always buys. | J: That's why I like Comet.
C: All flights, withdraw. | E: Gladly.
O: Halcyon, you made that look easy. | R: It wasn't.
O: Nothing left on radar but you four. | J: That's how I like it.
C: Orchard flights, break off. This is costing too much. | J: Did they just quit? | O: They just quit.`,
  win_defences: `
O: Air defences are down. Nicely done. | R: The road is open.
G: We have no radar, no launchers and no orders. | C: Then walk.`,
  win_convoy: `
O: No ships left afloat. | B: Good. Can we go back to land now?
C: We've lost the frigates. | O: Yes, you have.`,
  win_bombers: `
O: All bombers down. The town thanks you. | P: The town really does thank you.
P: The sky is quiet. Halcyon, thank you. All of you. | J: Any time. Well, not any time.`,
  win_ace: `
O: Their ace is down, Comet. They'll be talking about this one. | J: I'm going to be talking about this one.
C: Nobody fly near Halcyon again. That's an order. | O: Good order.`,
  win_hold: `
O: Reinforcements are here. You did it, Halcyon. | B: I can't feel my hands. | J: I can't feel my face!
C: They held. How did they hold? | O: Ask them nicely some time.`,
  win_trucks: `
O: Nothing crossed the border. | B: The border smells of petrol now.
K: I quit. I quit, and I'm walking home.`,
  win_escort: `
T: That's the last crate. Pelican owes you a very large drink. | B: Pelican, I will hold you to that.
T: Pelican is heading home. Couldn't have done it without you. | R: Safe flight.`,
  win_intercept: `
P: Nothing came. Nothing came down at all! | O: That's Halcyon for you.
O: All missiles down. A lot of people get to sleep tonight. | w: Including us?`,
  win_raid: `
O: Nothing left on that airfield but smoke. | B: And one very nice windsock.
C: Airfield, how many jets do we have left? | G: Is zero a number?`,
  win_chase: `
A: We're going down! Control, we're going down! | O: Their eyes are gone. Good work, Halcyon.
O: Orchard is flying blind now. | J: Some of them flew like that already.`,
  late: `
O: They're through. We... we lost them.
O: Too late. They're gone, Halcyon. | R: Next time.`,
  late_escort: `
T: Pelican is going down! I'm sorry... | O: Pelican? Pelican, respond.`,
  late_intercept: `
O: The town's been hit. Come home, Halcyon.`,
  late_trucks: `
K: We're across! We made it! | O: They're over the border. We can't follow.`,
  late_chase: `
A: Home at last. | O: It's out of range. Let it go.`,
  down: `
O: Comet? Comet, respond! | w: I saw a parachute. I think I saw a parachute.
E: Halcyon lead is down! | C: Confirm that. | E: Confirmed!
J: No. No, no, no. Comet! | R: Stay together. Get to the crash site.
O: We lost Comet. All aircraft, pull back.`,
  // ---------------------------------------------------------------- things that only happen in some sorties
  drop: `
T: Crate away! | O: Good drop.
T: There it goes. Somebody down there gets dinner tonight. | B: What kind of dinner?
P: We see the parachute! Thank you, Pelican!
T: One more gone. She's flying lighter already.
C: They're still dropping supplies! | E: We're trying!`,
  friendhit: `
T: We're hit! Get them off us!
T: Holes in the wing, holes in the wing!
T: Halcyon, a little help would be lovely!
O: Pelican is taking fire! Get those fighters off!
R: They're on Pelican. Go.
E: The big one is a sitting duck!`,
  salvo: `
O: Another salvo. Go and meet it.
O: More missiles inbound. Same target.
C: Next salvo away. They can't stop them all. | R: Watch us.
P: The sirens again. How many more? | O: As many as it takes.`,
  through: `
O: One got through! We can't afford many more!
P: That was close! That was very close!
O: Impact near the town. Stop the rest!`,
  takeoff: `
O: One is taking off! Catch it while it's slow!
G: One is up! Go, go, go!
E: I'm in the air! Where are they?
B: Hey, that one's leaving! | J: Not for long.`,
  column: `
O: Another column, on a different road. | B: How many trucks do they own?
K: Second convoy, moving out. What happened to the first? | C: Don't ask. Drive.`,
  hunted: `
O: Fast contact, coming straight for you, Comet. That one's an ace. | N: Found you.
N: Comet. I've been looking for you all day. | O: Watch yourself. That one's here for you alone.
O: Someone just went to full power, and it isn't us. | N: Don't run. It's undignified.`,
  halfway: `
O: Halfway there. Keep it up, Halcyon. | B: Only halfway?
O: Reinforcements are closer. Not close. Closer.
C: Why are they still flying? | E: I ask myself the same thing.`,
  engine: `
O: Engine down! Leviathan is losing height!
L: We've lost an engine! Shift power to the others!
J: It's tilting! It's actually tilting!
L: Damage control to the engine deck! | L: There is no engine deck!`,
  // ---------------------------------------------------------------- quiet moments: Halcyon
  idle: `
J: I bet I get more than Rook today. | R: You won't. | J: I bet I get more than Brick, then. | B: Hey.
B: Did anyone else skip breakfast? | J: You had two. | B: That was before breakfast.
J: Rook, do you ever smile? | R: I'm smiling now. | J: It doesn't sound like it.
B: If I bail out, tell my dog I love him. | J: You don't have a dog. | B: Then tell someone's dog.
R: Eyes open. It's quiet. | J: You hate quiet. | R: I don't trust it.
J: Sable, what do you do up there all day? | O: I watch you miss.
B: I named my jet. | J: What? | B: Sandwich. | R: Of course you did.
J: When this is over I'm going somewhere with a beach. | B: Too much water. | J: You sit in the shade, Brick.
O: Juno, you're drifting out of formation. | J: I'm scouting. | O: You're drifting.
R: Comet flies like someone who isn't thinking about it. | J: That's a compliment. He never does those.
B: Do you think they get dental? Orchard, I mean. | J: They get paid per plane. | B: Ours or theirs?
J: How much fuel have you got, Brick? | B: Enough. | R: That's not a number. | B: It's a feeling.
O: Halcyon, keep the radio clear, please. | J: We're keeping it warm.
J: Rook, what were you like at flight school? | R: Quiet. | J: So nothing changed.
B: My wing makes a funny noise. | R: Which wing? | B: The one I haven't told the mechanics about.
R: Check your six, everyone. | J: Clear. | B: Clear. Handsome, too.
J: I'd like it noted that I'm being very disciplined today. | O: Noted. | R: It's been two minutes.
O: Weather is holding. | B: So is my lunch. Barely.
B: What do you call a jet with no pilot? | R: Don't. | B: Plane sailing. | J: I'm shooting him down.
J: Does Comet ever talk? | R: Comet flies. It's enough.
B: Comet, you're low on conversation again. | J: Comet's the strong silent type. | B: I'm the strong loud type.
R: Someone has to fly home the slow way and count the wrecks. | B: I'll do it. I like counting.
J: Last one to land does the paperwork. | R: You always do the paperwork. | J: I know. I'm hoping.
O: You're all still on my radar. I like it when that's true. | w: So do we, Sable.
B: Is it warm in anyone else's cockpit? | J: That's a warning light, Brick. | B: Ah.
J: I dreamed I was a helicopter. | R: Focus. | J: It was very relaxing.
w: Fuel is good, weapons are good. | v: Mood is good. | O: Discipline is fair.
R: They're better than last month. | J: So are we.
B: One day I'll fly something with a kitchen. | J: Pelican has a kitchen. | B: Pelican has a KITCHEN?
O: Sable to Halcyon. Just checking you're awake. | J: Rook might not be. | R: I heard that.
J: Truth or dare, Rook? | R: Truth. | J: Who's your favourite? | R: Sable. | O: Thank you, Rook.
B: I think my seat's broken. | R: How? | B: It keeps telling me to eject.
J: Three o'clock is clear. | B: It's gone three already?
R: Don't waste missiles on wide shots. | J: He's talking to me. | R: I'm talking to everyone. Mostly you.`,
  alone: `
O: No wingmen today, Comet. Just you and me.
O: It's quiet without the others. I even miss the food talk.
O: You're outnumbered. You usually are.
O: I'm watching everything I can. Watch the rest.
O: Rook says to check your six. He made me promise to tell you.
C: Halcyon lead is alone. | E: Alone? That's worse. Nothing to distract them.
E: Where's the rest of the squadron? | C: Doesn't matter. Find the one.
O: Juno wants to know if you're winning. I said you were busy.`,
  // ---------------------------------------------------------------- quiet moments: Orchard
  foe: `
E: Anyone see them? | F: They're everywhere. | E: There are four of them! | F: They're everywhere!
E: They told us this would be a patrol. | F: They told us we'd be paid on Friday, too.
C: All flights, there's a bonus for whoever gets Halcyon lead. | E: How big? | C: Big. | E: Is it tax free?
E: That {jet} is after me! | F: Turn, {E}! | E: I AM turning!
E: I used to fly holiday charters. | F: Do you miss it? | E: Every day. Today, a lot.
F: {E}, you're out of formation. | E: What formation? There's no formation left!
E: Is that the {jet}? The one from the briefing? | C: Yes. Engage. | E: The briefing said avoid.
C: Reports say Comet was trained by Magpie. | E: And nobody thought to mention that?
E: I've got a bad angle. | F: You've got a bad everything.
F: Cover me! | E: Who's covering me? | F: We'll form a queue.
C: Stay in pairs. Don't chase alone. | E: My pair is gone. | C: Then find another.
E: Do we get danger pay for this? | C: It's in the contract. | F: Page forty. I checked.
E: They fly like one animal. | F: Then go for the head.
C: What's happening up there? | E: They're winning! | C: Be specific. | E: They're winning a lot!
E: My warning light is on. | F: Which one? | E: All of them.
F: Try to get behind the leader. | E: I've been trying since I took off!
E: Who signed me up for this? | F: You did. Two years, no refunds.
C: Orchard thanks you for your commitment. | F: Is that a recording? | C: Orchard thanks you for your commitment.
E: I see the leader. Going in. | F: Not alone, {E}! | E: Somebody has to!
F: If we get home, I'm growing actual apples. | E: I'll buy a crate.
E: Their AWACS sees everything. | F: Then why don't we have one? | C: Budget.
C: Reminder, damaged aircraft are deducted from your pay. | E: You're joking. | C: Reminder ends.
E: Don't let them get behind you! | F: Where else would they be?
F: {E}, how's your fuel? | E: Enough to get home. | F: Lucky.`,
  foesolo: `
E: Control, I'm the last one up here. | C: Help is on the way. | E: Is it? | C: Hold on.
E: It's just me now. | C: Then it's all yours. | E: I don't want it all!
E: Requesting permission to leave. | C: Denied. | E: Requesting it again.
E: They're all coming for me. All of them.
E: I can do this. I can do this. I can't do this.
O: Only one fighter left. | J: Aw. It looks lonely.`,
  foeground: `
G: Can anyone see them? | G: I can hear them. That's worse.
G: Keep that gun moving! Lead the target!
G: Ammunition! We need more over here!
G: They said the fighters would keep them busy. | G: They said a lot of things.
G: How fast is that thing? | G: Too fast. Just fill the sky.
G: Stay under the nets. Maybe they won't see us. | O: I can see them, Comet.
G: I joined the ground crew to be safe. | G: How's that going?
G: Aim ahead of it! Ahead! | G: I am aiming ahead! It's still ahead!`,
  foeship: `
S: All guns, track that aircraft! | S: Which one? | S: The one shooting at us!
S: Hard to port! Make us a smaller target! | S: Sir, we're a frigate.
S: Radar's full of noise. | S: That isn't noise. That's Halcyon.
S: Where's our air cover? | C: Working on it. | S: Work faster!`,
  foebomber: `
H: They're coming round again! Gunners, wake up!
H: How far to target? | H: Too far.
H: Escort, where are you? | E: Behind you. Trying to stay alive.
H: I can see that {jet} from my window. I'd like to not.
H: Keep her steady. | H: She is steady. It's everything else that isn't.`,
  foetruck: `
K: Faster! | K: It's a fuel truck, not a race car!
K: Why am I always at the back? | K: Because you asked too many questions.
K: Gun truck, are you awake? | G: Would you like to swap?
K: How far to the border? | K: You asked a minute ago.`,
  foeradar: `
A: They're still behind us! | E: We see them. Keep going.
A: This aircraft was not built for this. | C: Nobody's was. Fly.
A: Turning again. Hold on to your coffee.
A: We can see every aircraft on the map. I wish we couldn't see that one.`,
  // ---------------------------------------------------------------- the place, the hour, the jet
  at_canyon: `
J: Who puts a war in a canyon? | R: Someone with no room to turn.
O: I lose you when you go under the rim. Come up now and then.
B: Those rocks are very close. | R: Those rocks haven't moved.
E: Follow them into the canyon! | F: You follow them into the canyon!`,
  at_islands: `
B: Water. Everywhere. | J: That's what makes them islands, Brick.
J: That beach. That one there. That's my beach.
R: Use the islands. Put rock between you and them.`,
  at_farm: `
B: I grew up near fields like these. | J: Is that why you're like this?
R: People live down there. Keep it off the villages.
J: Mind the wind turbines. | B: They should mind me.`,
  at_desert: `
J: It's all sand. | B: And tanks. | J: Sand and tanks.
O: There's nowhere to hide out here. For them, or for you.
B: Are those pyramids? | R: Eyes up. | B: I'm just saying, they're pyramids.`,
  at_lakes: `
J: Okay, this place is actually beautiful. | R: Shoot first. Look later.
B: I'd put a cabin right there. | J: By the water? | B: Far from the water.`,
  at_ice: `
B: If I bail out here, I'm a snowman.
J: My canopy is freezing over. | R: So is theirs.
O: Water temperature is two degrees. Please stay in your aircraft.`,
  at_night: `
R: Use the dark. They're as blind as we are.
J: I can't see a thing. | B: Look for the ones on fire.`,
  at_city: `
P: Meridian Tower to Halcyon. Please don't hit any buildings. | J: We'll do our best!
O: Mind the towers, Halcyon. | B: I can see people in the windows. They're waving!
J: I used to live on that street. | R: Then fly well.`,
  at_town: `
P: We can see you from the bridge. The children are counting jets.
B: Old towns have the best bakeries. | J: Not now, Brick.
R: Those roofs are four hundred years old. Keep the fight up here.`,
  at_gulf: `
J: Sea on one side, sand on the other. | B: I'll take the sand.
P: Coast control to Halcyon. The harbour is counting on you.
O: Tall towers along the coast. Don't meet one.`,
  dark: `
J: Look at that sky. | R: Look at your radar.
O: It's dark down there. Trust your instruments.
E: I can't see them in this light! | F: Look for the muzzle flash! | E: That's too late!`,
  storm: `
O: Thunderstorm over the area. Lightning doesn't take sides.
B: I don't like thunder. | J: You drop bombs for a living. | B: That's different. That's mine.
E: This weather is terrible! | F: This DAY is terrible!`,
  sunny: `
J: The sun's right in my eyes. | R: Then put it in theirs.
R: Come out of the sun. They won't see you.`,
  jet_f16: `
J: That F-16 suits you, Comet. | R: Small, quick, no nonsense.
E: It's only an F-16! | F: Tell that to everyone it shot down!
F: How does an F-16 turn like that?`,
  jet_a10: `
B: Comet brought the A-10! Best day ever! | J: He's crying. He's actually crying.
G: That sound... it's an A-10! Everybody down!`,
  jet_f14: `
J: Is that a Tomcat? My grandfather had a poster of that. | R: I had that poster.
E: The Tomcat sees us from miles away! | F: Then stop flying in a straight line!`,
  jet_f18: `
R: Slow it down, Comet. That jet likes it slow.
E: It nearly stopped in the air! | F: It's a Super Hornet. They do that.`,
  jet_f15: `
E: Eagle! It's an Eagle! | F: Nobody has ever beaten one of those.
O: Nothing out there can catch that Eagle, Comet.`,
  jet_su35: `
E: Is that Flanker one of ours? | C: Negative! Negative! It's Comet!
J: Wearing their colours, Comet? | R: Wearing them better.`,
  jet_su37: `
E: Did that thing just fly backwards?
J: Canards AND nozzles. Show-off. | B: I'd show off too.`,
  jet_f35: `
C: I have nothing on radar. | E: It's right in front of me! | C: I have nothing on radar!
J: Where's Comet? | O: That's rather the point of that jet.`,
  jet_f22: `
E: I had a lock. It just... went away.
F: Something is out here with us. | C: Radar is clear. | F: Radar is WRONG!`,
  // ---------------------------------------------------------------- how you are flying
  lowfly: `
R: Low is good. That low is very good. | B: That low is a haircut.
O: Comet, you're lower than some of the trees.
G: It went right over us! I lost my hat!`,
  fast: `
J: Slow down, Comet! Some of us paid for these engines!
O: You're moving, Comet. I like it.`,
  hurt: `
w: Comet, you're leaking something. | v: Is it important? | w: It looks important.
O: You're damaged, Comet. Pick your fights.
E: The leader is hurt! Get in there!`,
  many: `
C: {n} losses. {n}! | F: We can count!
O: {n} down for you alone, Comet. | J: I'm not jealous. I'm a little jealous.
E: That's {n} of us now. | F: Stop counting!`,
  // ---------------------------------------------------------------- Magpie and Leviathan
  magpie: `
M: You still hold your turns too long, Comet. | R: Don't listen to her.
M: I kept your old helmet, you know. | O: Magpie, come home. | M: I am home.
M: Rook. Still flying behind someone else? | R: Behind someone better.
M: Orchard pays better, Comet. That's all it ever was. | J: That's a terrible reason!
M: Show me something I didn't teach you.
J: She's so fast! | R: She was always fast.`,
  leviathan: `
L: Leviathan to all fighters. Keep them off the engines!
O: It's bigger than the harbour. Take it one engine at a time.
B: How does that thing stay up? | R: Engines. Four of them. | B: Not for long.
P: Meridian Tower here. It's blocking out the sun. | O: We're on it.
L: Turrets, fire at will! | L: Which one is Will? | L: Fire!
J: I've shot at buildings smaller than that. | R: You've shot at buildings?`,
};
// How much a line matters: a higher one cuts in on a lower one. Everything not named here is a 2.
export const PRIO = { missile: 3, sam: 3, low: 3, again: 3, stall: 3, time: 3, down: 5, win: 5, late: 5, open: 4, hunted: 4 };
// Seconds before the same subject comes up again, and how often it is mentioned at all.
export const REST = { kill: 4, killground: 5, wing: 9, streak: 10, missile: 9, sam: 9, dodge: 8, flared: 8, hit: 9, low: 14, stall: 12, bump: 15, evade: 9, miss: 14, special: 14, bomb: 12, far: 12, rail: 10, longshot: 8, closekill: 9, mig31: 40, rocket: 18, laser: 18, friendhit: 8, drop: 4 };
export const ODDS = { kill: .75, killground: .75, wing: .6, dodge: .8, hit: .7, evade: .7, miss: .5, special: .5, bomb: .6, far: .6, rail: .6, longshot: .8, closekill: .7, rocket: .5, laser: .6 };

const parse = (s) => s.split(' | ').map((l) => { const i = l.indexOf(': '); return [l.slice(0, i), l.slice(i + 2)]; });
export const TALK = Object.fromEntries(Object.entries(T).map(([k, s]) => [k, s.trim().split('\n').map(parse)]));
// Orchard names its pilots after what grows there.
export const CROPS = ['Quince', 'Damson', 'Medlar', 'Bramley', 'Russet', 'Pippin', 'Cobnut', 'Mulberry', 'Sloe', 'Perry', 'Bullace', 'Greengage'];
export const NAMES = { O: 'Sable', R: 'Rook', J: 'Juno', B: 'Brick', T: 'Pelican', C: 'Orchard Control', M: 'Magpie', N: 'Blackthorn', L: 'Leviathan', A: 'Orchard Eye' };
export const POOLS = { P: ['Ground control', 'Civil radio'], G: ['Orchard gunner', 'Orchard battery', 'Orchard ground'], S: ['Orchard frigate', 'Frigate bridge'], H: ['Cider One', 'Cider Two', 'Cider Three'], K: ['Convoy lead', 'Truck Two', 'Truck Three', 'Truck Four'] };
export const OURS = new Set(['O', 'R', 'J', 'B', 'w', 'v', 'T', 'P']);
