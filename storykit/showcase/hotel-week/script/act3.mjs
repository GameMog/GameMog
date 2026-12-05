// Hotel Week, ACT III: Days Six and Seven (Mission 11 to Mission 14, Nights Six and Seven). Notation: dsl.mjs.
// Day Six: rain, fog, isolation, night driving and betrayal.
// Day Seven: hard daylight on the waterfront, a violent dusk, then a calm, clear night.
import { scene } from './dsl.mjs';

// ═══ DAY SIX · MONDAY · THE LAST RIDE ═══

// ── Goonstown Story v2 (C4), the owner's answers of 4 Dec: Act III opens with the rescue from 1413. Jake and Jenna go next
// door; Doug's task force storms in "on a tip", captures the women and unmasks them on camera; Doug's cover holds. Dana:
// "He sent you everywhere else." Ocampo's guilt and the master key. Lines from the retired Act II calls reused word for word.
scene('M11.key', { title: 'Master key', clock: '06:02', light: 'dawn', where: 'halcyon', kind: 'cut', room: 'hotel-lobby' }, `
> Dawn, grey through the revolving door. Jake at the desk in yesterday's hoodie, a hotel towel knotted round his ribs under it. Jenna comes in behind him with two coffees and gives him neither. Ocampo, at the end of his night shift, has his crossword folded and is not doing it.
JAKE/hushed: Fourteen-thirteen.
OCAMPO: You asked me that yesterday.
JAKE: You didn't answer.
OCAMPO/sad: Nobody in a white mask books a room. A company does. Privacy requested, cash for the quiet. And I sold it to them.
> He slides an envelope across the marble, still sealed.
OCAMPO: "I didn't see you." I said it every night this week. I was saying it to the wrong people.
> On top of the envelope he lays a key card with a brass stripe: MASTER.
OCAMPO: Room service goes up at a quarter past six. They always open for room service.
MANDI: How do you know?
OCAMPO: They've ordered avocado toast four mornings running.
JAKE: Ocampo...
OCAMPO/warm: Go and get her, Mr. Fourteen-twelve. I'll watch the elevator. It's the one thing I'm good at.
// His guilt, paid back in the only currency he has: the key and the timing. Jenna takes the coffees with her.
`);

scene('M11.next', { title: 'Next door', clock: '06:15', light: 'dawn', where: 'halcyon', kind: 'cut', room: 'hotel-corridor' }, `
> The fourteenth floor. The room-service cart, a silver lid, and on top of the lid, one perfect avocado. Jake pushes the cart. Jenna stands flat to the wall beside 1413, out of the spyhole.
MANDI/hushed: Knock like a waiter.
JAKE/hushed: How does a waiter knock?
MANDI/hushed: Like he doesn't care what's inside.
> Two knocks. A pause. From inside, two knocks answer: the crew's joke. The chain comes off. A white three-hole balaclava in the gap, reading the card on the cart.
WHITEOUT/deadpan: "Compliments of the house." We're not the house.
MANDI: You are now.
> Jenna's shoulder takes the door. The master key does the deadbolt. Inside: hotel-white walls, a corner of a headboard, Dana on the edge of the made bed with a cup of tea, and a second mask coming over the bed at Jenna with a grin in the bottom hole.
ROCKY: Jenna! In a hallway! Like old times!
MANDI: Old times you lost.
> The third mask does not move. She sits by Dana with a blood-pressure cuff in her lap.
STITCH: Nobody touches her. She's at one-twenty over eighty, and I'd like to keep her there.
DANA: Jake.
JAKE: Hi. I brought breakfast.
DANA/angry: You went alone.
JAKE: Not this time.
> Whiteout reads the fire plan on the back of the door, flat, like a parking sign.
WHITEOUT: Fire exit. Left. Thirty meters. Rule eleven. We leave.
MANDI/deadpan: Rule twelve. You don't.
// Then the elevator chime, twice, and boots on the carpet.
`);

scene('M11.raid', { title: 'Hero of the hour', clock: '06:19', light: 'dawn', where: 'halcyon', kind: 'cut', room: 'hotel-corridor' }, `
> Boots. Long guns. The corridor fills with uniforms, a news camera behind them with its light already on, Ruiz near the back with his weapon low. Doug is first through the door, badge out, unhurried.
DOUG/shout: Police! On the floor! Everybody on the floor!
DOUG: Easy. Easy. Nobody's hurt. Hands where I can see them, ladies.
JAKE: How did you...
DOUG/warm: A tip, Hotel Guy. Anonymous. Somebody in this hotel finally did the right thing.
> The uniforms put the three women face down on the carpet. For the camera, Doug pulls each white balaclava off himself.
DOUG: Nia Adeyemi.
> A shaved platinum crop. Whiteout blinks into the camera light and reads the station's call sign off it.
WHITEOUT/deadpan: Channel Nine. Of course.
DOUG: Roxanne Kapoor.
> A braided black ponytail, the grin without the mask. She finds Jenna.
ROCKY: See you around, Jenna.
DOUG: Wren Halloran.
> Short grey-blonde hair, reading glasses on a chain. Stitch looks only at Jake.
STITCH/hushed: Her phone. I didn't delete it.
DOUG: Three kidnappers, one mother safe. That's the task force. You can write that down.
> A uniform puts a grey blanket round Dana. Jenna takes it off and puts her own white coat round Dana instead.
MANDI: She's cold. Not stupid.
> Dana walks out past Doug with her hand through Jake's arm. At his ear, under the camera's noise:
DANA/hushed: He sent you everywhere else.
JAKE/hushed: I know.
DANA/hushed: Then prove it.
> Whiteout is walked past Doug in cuffs. She doesn't turn her head.
WHITEOUT/deadpan: Rule nine, Detective.
DOUG: Get her out of here.
// Doug's cover holds: the hero of the hour, on camera, in the hotel he sent Jake away from for two days. Only Jake hears "rule nine": always answer the detective.
`);

scene('M11.curb', { title: 'He didn\'t wipe mine', clock: '06:40', light: 'dawn', where: 'halcyon', kind: 'street' }, `
> The Geary kerb. Three patrol cars, the news truck's mast going up, Doug in the camera light with his hand on Ruiz's shoulder. Park's grey car pulls in behind them all. She gets out with an umbrella she doesn't need yet.
PARK: Dana. I'm taking you somewhere with a lock on the door.
DANA: I've had a lock on the door for two days. Try again.
PARK: Somewhere with a lock and good coffee.
DANA: Better.
JAKE: The video's gone, Dana. He wiped my phone. He wiped the police copy.
DANA: He didn't wipe mine.
> She puts her phone in Park's hand, not Jake's.
PARK: To me. Not to anyone with a badge. To me.
DANA: Then the coffee had better be good.
> Across the street Doug is telling the camera about teamwork.
MANDI/deadpan: Look at him. He's going to get a medal.
JAKE: Then he'll have to stand still for it.
`);

scene('M11.offer', { title: 'The arrangement', clock: '08:00', light: 'rain-morning', where: 'room-1412', kind: 'call' }, `
> By eight the whole city has seen Doug carry the day on the morning news, and is still looking for Hotel Guy. Rain on the window, the first June rain in years. Doug calls with an offer. His voice is the same as on Day Two. That is the worst thing about it.
DOUG/smug: Morning, Hotel Guy. You're welcome.
DOUG*: Here's the arrangement. Ray Mercer shot your grocer, acting alone. Last night he drew on me and I put him down.
+ You were there. You saw him draw, and with his last breath he said he was sorry about the old man.
+ You sign that and you're my hero witness again. The photos go away. The blood test gets lost.
JAKE*: And Victor?
DOUG*: Turns up tomorrow, confused and alive. And you, Hotel Guy, go back to your nice room.
+ A day and a half from now your game comes out, and you play it. That's the week you paid for. I'm giving it back.
JAKE*: And if I don't sign?
DOUG*: Then you're a man with drugs in his blood who was at two shootings in five days. Six o'clock. Bring a pen.
// This is the temptation of the whole game: the consequence-free week Jake booked, offered back by the man who took it. Hold the silence after it.
~ 1.2
JAKE: Okay. I'll bring a pen.
// "Okay" is what Jake says before he disagrees. He brings a pen, and a watch.
`);

// (C3.2, the owner's dead air: the Waymo to Park's office, a voicemail on the way)
scene('M11.taxi', { title: 'Voicemail', clock: '10:40', light: 'rain', where: 'robotaxi', kind: 'taxi' }, `
> In the back of the Waymo, rain on the glass, Jake calls Dana. It goes to voicemail.
JAKE/hushed: It's me. I'm fine. Don't watch the news.
// (C3.4, the dead air: the rest of the ride, Jake to his chat)
~ 3
JAKE/hushed: Chat, if you're still out there. I'm in a Waymo, in the rain, on my way to wear a wire that isn't a wire.
~ 3
JAKE/hushed: Thirteen years I waited for this week. I pictured it with more cheat codes.
`);

// (C3.4, the dead air: Sal walks him into the paint booth, Jake talking the whole way (gen.mjs barks))
scene('M11.struggle', { title: 'The booth', clock: '19:06', light: 'rain-night', where: 'body-shop', kind: 'fight' }, `
JAKE/urgent: Big guy. Big guy! We can talk about this!
JAKE/urgent: I have a reservation! People will notice I'm gone!
`);

scene('M11.watch', { title: 'His wrist', clock: '11:00', light: 'rain', where: 'post-clinic', kind: 'cut', room: 'office-exec' }, `
> Park plans a controlled meeting. Jake will carry no wire. His cellular watch will hold an open call to her recorder, under her authorization. A borrowed office above the clinic on Post Street, rain sheeting down the glass, a tech fitting the watch to his wrist.
PARK*: He's old school. He'll take your phone. He won't think about your wrist.
JAKE: What if he does?
PARK: Then you're a man wearing a watch. Let him talk. He likes to talk. Don't argue with him.
JAKE: I'm going to argue with him.
PARK/deadpan: I know. Try to argue slowly.
`);

scene('M11.jensen', { title: 'The keys', clock: '17:20', light: 'rain-dusk', where: 'emb_mission', kind: 'cut', room: 'car-garage' }, `
> Goonstown (the owner, 2 Dec): no walk to the meeting. Under the Mega Corp tower on the Embarcadero, a private garage gone to shadow: three amber pendants on long cords, a backlit shelf of bottles, rain loud in the drains. Jensen Wong, CEO of Mega Corp, in his black leather jacket, waits beside a purple supercar with no badge on it anywhere.
JENSEN: Hotel Guy. Four million views, and you still come in through the side door.
JAKE: Mr. Wong. I didn't know you knew my name.
JENSEN: I sign it every two weeks.
~ 1.0
JENSEN: You're meeting Detective Doug at six. Don't look surprised. Half this city's money comes through this building. So do half its secrets.
JAKE: Then you know what he wants.
JENSEN: He wants you small. You show up in a robotaxi, you're a passenger. Passengers sign things.
> He holds out a key fob, purple like the car.
JENSEN/deadpan: So don't show up as a passenger.
JAKE: Is that a company car?
JENSEN: Everything's a company car when it's your company.
JAKE: Okay. I'll bring it back.
JENSEN: Bring yourself back. The car's insured.
// Doug's "everything's on the house" turned inside out: Jensen gives without a favour owed, and that is its own kind of leash. Jake takes the keys anyway. No more passenger seat.
`);

scene('M11.grab', { title: 'Two blocks early', clock: '17:50', light: 'rain-dusk', where: 'market-st', kind: 'street' }, `
> Five fifty. Market Street in the rain. He leaves the purple car at the kerb two blocks from the meeting place, and two men in rain jackets fall in beside him, one on each arm. Kessler takes his phone out of his pocket like a pickpocket who doesn't care if you notice. They put him in Doug's car.
KESSLER: Hands where he can see them, Hotel Guy.
// Stage the ride as a mirror of Mission 03, shot for shot: the same seat, the same dashboard, the same streets, now in rain. A coffee is waiting in the cup holder.
`);

scene('M11.ride', { title: 'The last ride', clock: '18:00', light: 'rain-dusk', where: 'doug-car', kind: 'ride' }, `
> The same seat. The same dashboard. The same streets, Tenderloin and Civic Center, now in rain, the wipers keeping time. A coffee waits in the cup holder, sweating.
DOUG*: Thirsty?
JAKE*: No.
DOUG*: (almost fond) You could've bought your vegetables and gone home.
JAKE*: I tried.
// Doug's last ride is the one speech in the game that may run longer than five lines. He finally tells it straight, and he enjoys it, and that is the horror.
DOUG*: I knew it was Ray before you finished showing me that video.
+ I put you in this seat to find out what you had, and you had four seconds and a conscience. I could work with four seconds.
JAKE*: And the kid on the bike? ||| And the kid in the wrong jacket?
DOUG*: Teo would've done eighteen months and been fine. You wouldn't even give me that.
+ Then the grocer. Then Park. Every door I left open for you, you walked past.
JAKE*: You call those doors.
DOUG*: I call it mercy! Price has money. I had a badge and a city that eats its cops. So I learned the arrangements.
+ Everybody gets something. The shops get quiet streets. Price gets his contracts. The politicians get their numbers.
JAKE*: And Victor gets a bullet.
DOUG*: Victor gets what happens when you keep a book on people.
> He sets the statement and a pen on the console.
DOUG*: Sign it. Go play your game.
JAKE*: It didn't happen that way.
DOUG*: It happens the way it's written.
JAKE*: Then write it without me.
DOUG*: You have a son coming. Think about what he reads about his father.
JAKE*: I am. People like you are why nobody trusts anything, Doug. You didn't fix the system. You're what's wrong with it.
> Doug's composure breaks for the first time in the game. He hits the wheel and shouts.
DOUG/shout: You think I don't know what's wrong with it? I've been holding it up for twenty-two years with my bare hands!
~ 1.0
> Then he sees the green dot on Jake's wrist.
DOUG*: What is that?
JAKE*: It's a call. It's been a call since Market Street. Doug, you're not on mute.
> Doug tears the watch off and throws it into the rain. He drives in silence: under the freeway, toward the industrial waterfront, the wipers the only sound.
~ 1.2
`);

scene('M11.shop', { title: 'Nobody', clock: '19:00', light: 'rain-night', where: 'body-shop', kind: 'cut', room: 'body-shop' }, `
> A body shop under the freeway near the industrial waterfront. Roll-up door half open. Fluorescent tubes. A radio playing old soul. A local crew works there, three people Doug has kept out of prison for years: Auntie, who runs it, sixty, reading glasses and a shop apron; Sal, big and slow; and Junie, who is nineteen.
DOUG*: This is Jake. He's nobody. A drunk with no people. He wandered in here tonight and tried to rob you.
> He leaves an envelope on a tool chest.
DOUG*: (to Jake) You should've gone back to your hotel.
> He drives away. Sal walks Jake into the paint booth. The floor is covered in fresh plastic.
// Threat and helplessness, not torture. The scene turns on recognition, not on pain. Give the player a struggle that cannot be won.
`);

scene('M11.booth', { title: 'Say the thing', clock: '19:08', light: 'rain-night', where: 'body-shop', kind: 'cut', room: 'body-shop' }, `
JUNIE*: Hold up. Hold up. Auntie, look at his face.
AUNTIE*: I've seen his face. I'm trying to forget it.
JUNIE*: No, look. (He holds his phone beside Jake's head.) That's him. That's Hotel Guy. "Thirteen years. Do not disturb." That's the dude from {REDDIT}!
SAL*: Who?
JUNIE*: He booked a hotel for a week to play {GTA}. Four million people saw it. It's my lock screen.
AUNTIE*: (to Jake) Is that true?
JAKE*: It's one room. Not the whole hotel.
JUNIE*: Say it. Say the thing.
~ 0.8
JAKE*: Thirteen years. Do not disturb.
JUNIE*: I took launch day off for this game, Auntie. I'm not killing the hotel guy.
AUNTIE*: Nobody asked what you took off. (She looks at the envelope.) He told me you were nobody. No people.
JAKE*: I have four million people. I have a wife, and a son on the way, and an inspector who heard every word he said in that car.
AUNTIE*: He hands me the most famous face in this city and calls him nobody. You know what that makes me, Sal?
SAL*: Stupid?
AUNTIE*: The one they arrest. (to Jake) He wasn't paying us to kill you. He was paying us to be the ones who did it.
> She makes the decision the way she would price a repair.
AUNTIE*: Get up. Junie, give him his shoes. And your phone.
JUNIE*: My phone?
AUNTIE*: You'll get another one. He has calls to make. (to Jake) You never saw this place.
JAKE*: I'm very good at forgetting addresses.
JUNIE*: Can I get a picture?
AUNTIE*: No.
> He takes one anyway.
// The fame that made Jake a public suspect on Day Five saves his life on Day Six. Nobody in this scene is a hero. The crew spares him because Junie is a fan and because Auntie can count.
`);

scene('M11.rain', { title: 'Not saying it again', clock: '19:30', light: 'rain-night', where: 'body-shop', kind: 'street' }, `
> Outside, two of Doug's people are waiting in a car to confirm the job: Kessler and Jay. They see Jake walk out alive and come for him themselves.
JAY: He was supposed to come out in plastic.
KESSLER: Then he goes in the water. Same thing.
// The fight in the rain is desperate, and Jake loses it. He is hurt badly enough that it changes how he moves for the rest of the game.
> Then a patrol car slides in, lights and no siren, and Ruiz gets out with his weapon up.
RUIZ*: Step away from him. Step away! (to Jake) Get in. I said "he drew" once. I'm not saying it again.
`);

// ── Mission 12 ──
scene('M12.missing', { title: 'Done waiting in rooms', clock: '21:00', light: 'rain-night', where: 'ruiz-car', kind: 'call' }, `
> In Ruiz's patrol car, soaked, a hand pressed to his ribs. Dana is not answering. Six calls. Eight. Park calls him instead.
PARK: Dana walked out of my safe room an hour ago. She left a note on the coffee.
JAKE: What does the note say?
PARK: "Bad coffee." And under it: "Turn on the news."
JAKE/urgent: Doug's men are on every corner tonight, and she's going on television?
PARK/deadpan: She said you'd say that. She said to tell you she's done waiting in rooms.
// Not a disappearance: Dana taking control. The player should be scared for her for exactly as long as it takes her to call.
`);

scene('M12.chase', { title: 'Fog and rain', clock: '21:06', light: 'rain-night', where: 'ruiz-car', kind: 'chase' }, `
> The pursuit runs across the city: Ruiz driving, Jake navigating, Doug's last loyal car behind them, the skyline gone in rain and fog.
RUIZ/urgent: Which way, sir? Which way?
JAKE: Left. Left on Folsom, then right, it's one-way, he can't follow the wrong way.
RUIZ: He'll follow the wrong way.
JAKE: Then he'll meet a bus. Go!
RUIZ: Yes, sir.
JAKE: Stop calling me sir, Mateo, I'm a suspect!
RUIZ: Yes, sir.
> A blue coupe comes up out of the rain behind Doug's last car and passes it: Jay, alone at the wheel, nobody in the back to give him orders any more.
JAKE: Blue car. That's Jay.
JAY: Lights. Lane. Gone.
> Ruiz turns onto Folsom. Jay's gloved hand taps the roof twice, and he follows, the wrong way.
// Jay alone, the women in custody since dawn: he drives like a man who has nobody left to tell him no. His fate is Boyd's, unchanged (the bus).
`);

scene('M12.dana', { title: 'The hood of my car', clock: '21:20', light: 'rain-night', where: 'ruiz-car', kind: 'call' }, `
> Junie's phone rings in Jake's hand. The lock screen is Jake's own viral post.
DANA*: Jake.
JAKE*: Where are you? Did they...
DANA*: I'm sitting on the hood of my car in front of a live news truck at City Hall, with a cup of terrible coffee.
+ Two men followed me for six blocks. So I drove onto the sidewalk and parked under the brightest lights in the city. Let them try something on live television.
JAKE*: (laughing and crying) You parked on the sidewalk.
DANA*: I'm pregnant. I park where I want. Now listen. Park has everything: the video, the texts, the times. I gave it to her an hour ago.
+ That man does not get to decide the rest of our lives.
JAKE*: I'm done doing this alone.
DANA*: Say it again.
JAKE*: I'm done doing this alone.
`);

scene('M12.stock', { title: 'Where is the memory', clock: '22:10', light: 'rain-night', where: 'city-hall', kind: 'street' }, `
> Under the brightest lights in the city: Dana on the hood of her car, a news truck's mast up into the rain, Ruiz's patrol car pulled in behind. Park takes stock under an umbrella.
PARK: Ruiz's testimony. The watch recording. Your identification. The clinic's blood draw. The money trail.
DANA: My texts.
PARK: Your texts. That's a coordinated case.
PARK: Still missing: Victor, his book, and proof of who killed Mercer.
JAKE*: The car.
PARK*: What car?
JAKE*: I took a robotaxi to the bridge. It sat thirty feet from him with every camera running. He towed it. He thinks the car is where the memory is. ||| I took a robotaxi to the bridge. It sat thirty feet from him with every camera running. He had it hauled off. He thinks the car is where the memory is.
PARK*: Where is the memory?
JAKE*: Not in the car. And Elena, there was one outside Reyes Market too. It waited for me the whole time.
~ 0.8
PARK: That's a warrant. That's a warrant I can get by morning.
`);

scene('N6.ritual', { title: 'Night Six', clock: '01:00', light: 'late-night', where: 'halcyon', kind: 'ritual' }, `
PARK*: Every unit in the city thinks Hotel Guy ran. Nobody goes back to the hotel on the news. So that's where you're sleeping.
> The lobby at one in the morning. Ocampo slides a key card across the desk without being asked and does not say how long. Elevator. Fourteen. Ruiz sits in a chair in the hallway outside 1412.
> Jake takes the USB drive from the {PS5} and hands it through the door. He puts the ultrasound photograph inside his jacket.
RUIZ*: That thing you said. About the uniform.
JAKE*: Yeah.
RUIZ*: I've had it on all night and I can't feel it.
JAKE*: That might be the first good sign.
> The room phone rings. Not his cell. The room.
DOUG*: Still paying for that room, Hotel Guy. Might as well sleep in it.
JAKE*: They recognized me, Doug. Your crew. They'd seen the post.
DOUG*: (a long breath) Twenty-two years on these streets, and the internet saves you.
+ (A beat.) They heard a tired cop talk to a drugged witness. I've had worse weeks. Checkout's tomorrow.
> The line goes dead.
// The broken part of the ritual: tonight the room is guarded, and the call comes from Doug, not Dana.
`);

// ═══ DAY SEVEN · TUESDAY · CHECKMATE ═══

scene('M13.morning', { title: 'The story breaks', clock: '08:00', light: 'hard-day', where: 'room-1412', kind: 'cut', room: 'hotel-room' }, `
> The story has broken overnight: alleged misconduct by a private security contractor and members of a police task force. Hard daylight. Every channel.
ANCHOR: Nolan Price says tonight's contract signing will go ahead as planned, at eight p.m., and that any misconduct was the work of isolated individuals.
// One of them conveniently dead.
> Under the anchor, last night's footage from Folsom St: the bus, a blue coupe folded under its bumper, Jay in a neck brace on a gurney.
ANCHOR: And the task force detective who freed a pregnant woman from a downtown hotel on Monday morning has not answered his radio since midnight.
`);

scene('M13.partners', { title: 'The partnership ends', clock: '08:30', light: 'hard-day', where: 'doug-car', kind: 'cut', room: 'office-car' }, `
> The partnership ends on the phone. Doug in his car in a lot by the water, Price on speaker.
PRICE*: I need the book, Doug. Tonight, before I pick up that pen.
DOUG*: The book is the only reason you still return my calls.
PRICE*: I can't protect you.
DOUG*: You never could. You just paid like you could.
PRICE: Doug, if this comes back to me, then you and I are going to...
> Doug ends the call. For once, Price is the one who doesn't get to finish.
`);

scene('M13.falls', { title: 'A single morning', clock: '11:00', light: 'hard-day', where: 'noodle-counter', kind: 'street' }, `
> Doug's support falls away in a single morning. Auntie's shop is shuttered and empty, the roll-up door padlocked, the radio gone. Ruiz's locker at the station is cleared out, the door hanging open, one hanger swinging.
> At the noodle counter on Hyde, the owner sets down a bowl and, for the first time in twenty-two years, a bill.
HOANG: Eleven fifty.
~ 1.2
> Doug looks at the slip of paper for a long time. He puts a twenty on the counter.
DOUG: Keep it.
HOANG: No. Your change.
> Hoang counts the change into Doug's palm, coin by coin. His hands do not shake.
`);

scene('M13.table', { title: 'Four buildings', clock: '13:00', light: 'hard-day', where: 'post-clinic', kind: 'cut', room: 'office-exec' }, `
> Finding Victor takes three pieces: Mercer's last words about cold storage, the florist's port permit, and Dana, with the public contract filings from the hearing spread across a table in Park's borrowed office.
DANA: You know what's in public filings? Everything. Nobody reads them because they're boring. I'm pregnant and I can't drink. I read them.
DANA*: Price owns four buildings on the waterfront. One is refrigerated. It has a loading dock with a side door.
JAKE*: I know it. I've been there. I sat outside it on the second day and honked the horn for him.
~ 0.8
DANA: You honked for him.
JAKE: Twice. Very well. He said so.
`);

scene('M13.footage', { title: 'The neighborhood', clock: '16:00', light: 'afternoon-hard', where: 'post-clinic', kind: 'cut', room: 'office-exec' }, `
> At 4 p.m. the warrant return arrives from the robotaxi company. Park plays two clips on a laptop turned so they can all see.
> Under the bridge, from the sensor dome: Doug, the foghorn, the second gun. Outside Reyes Market, from the waiting car: Doug's unmarked car, parked around the corner eleven minutes before the first emergency call.
PARK*: He wasn't in the neighborhood. He was the neighborhood.
// "I'm always in the neighborhood" (Mission 02) is answered.
~ 0.8
PARK: The team goes in at half past seven. Forty people and a warrant. You'll be in Ruiz's car, behind the tape.
JAKE: Okay.
PARK/deadpan: Don't "okay" me. I've been "okayed" by you before.
> Park's phone buzzes on the table: an unknown number. She puts it on speaker without asking anyone.
STITCH: (on the phone) Inspector. Wren Halloran. I'm in a holding cell, I get one call, and my lawyer says I'm making it to you.
STITCH: I've put forty-one stitches into men who said they fell down stairs.
PARK: I'm listening.
STITCH: Every one of them got a coin after. I wrote down who, and when, and who handed it over. (beat) It isn't Doug's handwriting on the last page.
PARK: What do you want for it?
STITCH: A deal, a cell that locks from the inside, and for nobody to call me champ ever again.
// Stitch flips: the crew's bookkeeper, in custody since the 1413 rescue, hands Park the coin ledger, the paper trail to Che that the log alone can't give.
`);

// (C3.3, the owner's dead air: Ruiz's drive to the waterfront, the siren on; Jake leaves Dana a message in his earbuds)
scene('M13.raid', { title: 'A real promise', clock: '19:10', light: 'golden-hard', where: 'ruiz-car', kind: 'ride' }, `
> Ruiz drives with the siren on. Jake taps his earbud: Dana's voicemail.
JAKE: Dana. It's me. Don't call back, I can't pick up.
~ 3
JAKE: If you see me on the news tonight, I'm the one without the badge.
~ 3.5
JAKE: I'm coming home Saturday. A real promise. Not a Tuesday one.
// (C3.4: and Ruiz, the rest of the drive)
~ 3
RUIZ: Sir. Who's Dana?
JAKE: My wife. She thinks I'm at a gaming convention.
RUIZ: You are kind of at a gaming convention, sir.
~ 4
JAKE: Eyes on the road, Mateo.
RUIZ: Yes, sir.
~ 4
RUIZ/urgent: That's the truck. Cold storage, reefer running.
JAKE: Then we're not late. Yet.
// "Tuesday. I'll call Tuesday." (Mission 01) is answered.
`);

scene('M13.dock', { title: 'Nothing, very patiently', clock: '19:20', light: 'golden-hard', where: 'cold-storage', kind: 'street' }, `
> Ruiz's patrol car at the end of Terry Francois, engine ticking after the long drive. The cold-storage building in the low sun: the loading dock, the gulls, the diesel, the side door with no handle on the outside. Nothing has changed since Day Two except who is looking.
> A refrigerated truck is backed up to the dock with its back doors open and its cooling unit running. Two men in hi-vis walk fast between the truck and the building and do not carry anything.
RUIZ: Team's ten minutes out, sir. They're stuck behind a wreck on the freeway. We hold here.
JAKE: That truck's running its cold.
RUIZ: It's a cold-storage place.
JAKE: Nobody runs the cold on an empty truck. They're not loading boxes. They're loading him.
// Attention, the thing Jake has done all week. He sat outside this building for Doug once. Now he is looking at it for himself.
~ 1.0
RUIZ: Ten minutes.
JAKE: In ten minutes that truck's on the freeway, and Victor's somewhere we never find him.
> Jake takes out Junie's phone. The lock screen is his own post. He opens the robotaxi app.
JAKE: How many of these things does the city have?
RUIZ: The robot cars? Hundreds. Why?
JAKE: Because they all stop exactly where you tell them. (He books four rides, under four names, all to one pickup: the gate.) And then they wait.
> At the end of the street the first white crossover glides in and stops across the gate, roof dome turning. A second noses in beside it. A third. A fourth. Hazards ticking, nose to tail. The truck's driver leans on his horn.
ROBOTAXI: I will wait here with my hazard lights on.
RUIZ: What are they going to do?
JAKE: Nothing. Very patiently.
`);

scene('M13.rocky', { title: 'Round two, round one', clock: '19:26', light: 'golden-hard', where: 'cold-storage', kind: 'street' }, `
> Jenna gets out of the back of Ruiz's car. She has said nothing since the morning. The coat falls open in the wind off the water.
> On the dock, between the truck and the side door: Duke, his mask rolled up like a beanie, cracking seeds. Behind him a woman sits on a pallet with her elbows on her knees: no mask any more, a braided black ponytail, a snapped zip-tie still round one wrist.
DUKE/warm: Fur coat! Round two!
MANDI: Cute.
> Round two is shorter than round one. Duke ends it sitting against a forklift, zip-tied to it with his own tie, laughing.
DUKE/warm: Worth it, champ.
> The woman on the pallet stands up and rolls her shoulders. Rocky, a day out of a transport van with a bad door.
ROCKY: The van they put me in had a bad door.
ROCKY: Jenna Reyes. Jay said you'd come.
MANDI: Jay talks.
ROCKY: Jay drives. I fight. (the grin) Everybody on the block said you were the best.
MANDI: They said it about you.
ROCKY: So let's find out.
JAKE/hushed: Jenna.
MANDI: Go, Hotel. Get him. I've got the dock.
// Mandi meets her match: the one fight in the game she could lose. Jake goes to the door because she tells him to: she hands someone else the most important job.
> The fight is fast and even. Rocky lands the first two. Jenna lands the last one.
> Rocky on the boards, flat on her back, laughing at the sky. Jenna takes off her sunglasses.
MANDI/hushed: You were the best on the block.
ROCKY: (still laughing) Were.
> Jenna zip-ties her to the same forklift as Duke.
DUKE/warm: Hi, neighbor.
`);

scene('M13.door', { title: 'Doug\'s knock', clock: '19:28', light: 'golden-hard', where: 'cold-storage', kind: 'street' }, `
> Jake opens his door. Ruiz catches his sleeve.
RUIZ: Sir. I can't go in with you. A cop walks in there before the warrant, and Price's lawyers own everything we find.
JAKE: Then it's lucky I'm not a cop.
RUIZ: You're a suspect.
JAKE: Even better. Nobody'll be surprised.
// The choice that defines him. He has a broken rib, no phone of his own, no gun, and every reason to sit in the car. He could leave. He gets out.
JAKE: Wait in the car. When I'm at the side door, tap the horn twice.
RUIZ: Twice? Why twice?
JAKE: Because that's Doug's knock. He taught it to me on Thursday.
// Jake gives Ruiz the order Doug gave him on Day Two. The horn that made him an accomplice is now his key.
> He walks round the building the way Doug walked on Day Two, past the gulls and the diesel, to the side door with no handle on the outside. His ribs make him walk like an old man. He could still turn round. He doesn't.
> Behind him, from the patrol car, the horn: twice.
~ 1.2
> The door opens. The same man as on Day Two: white coat, hairnet, a cigarette already in his mouth, looking past Jake for Doug's car. He finds Hotel Guy instead.
JAKE: Hi. He's not coming.
> The man's hand goes to the door.
JAKE: Okay. Before you close that. There's a patrol car on the corner, forty police on the freeway, and four robot cars parked across your gate.
+ In about ten minutes this is the most filmed building in San Francisco. You can be the man inside it, or the man who went out for cigarettes.
~ 1.0
> The man looks at Jake's face for a long moment. He knows it; everybody does. He takes the cigarette out of his mouth, tucks it behind his ear, and walks away along the dock without hurrying. He leaves the door open.
// Negotiation, not force. Jake wins the way Auntie decided on Day Six: he lets the other man do the arithmetic.
`);

scene('M13.victor', { title: 'Wrapped in a moving blanket', clock: '19:34', light: 'golden-hard', where: 'cold-storage', kind: 'street' }, `
> Inside, the cold hits like a wall. Frost on the pipes, the smell of ammonia, aisles of pallets wrapped in plastic under blue lights. A forklift somewhere, beeping as it reverses. Voices on the far side of the floor, by the dock: men in a hurry.
JAKE/hushed: Okay. Every warehouse in every game I've ever played. The office is up a level, by the stairs, with a window over the floor. So the boss can watch.
// Thirteen years of games, used for the only thing they were ever going to be good for. The player reads the building the way Jake does; the office is exactly where he says.
> He finds the stairs. He finds the window, furred with frost. He finds the door.
> Victor is in a refrigerated office, wrapped in a moving blanket on a plastic chair, his reading glasses still on their cord. His lips are blue. His eyes open.
VICTOR*: Avocado man.
JAKE*: I owe you for the vegetables. I never paid.
VICTOR*: I wrote it down.
~ 1.0
> Victor opens the blanket. Inside it, against his chest, the cloth-bound book. The package they took from the store was a decoy: a bundle of old receipts. The real book he kept on his body for three days.
JAKE: Can you walk?
VICTOR: No.
JAKE: Okay. This is going to hurt one of us.
VICTOR: Both.
`);

scene('M13.carry', { title: 'You carry things for people', clock: '19:42', light: 'golden-hard', where: 'cold-storage', kind: 'street' }, `
> He gets Victor across his shoulders the only way his ribs allow, and carries him: down the stairs one at a time, along the aisle under the blue lights, past a man with a pallet jack who looks at them and decides he has seen nothing. The side door is still open. The gold light through it is the warmest thing in the building.
// The cost is in the body. Every step is the beating of Day Six. The player holds to keep walking; letting go sets Victor down to rest, and never drops him.
VICTOR/hushed: You carry things for people.
JAKE: It's a whole thing with me. Ask the news.
> Out onto the dock. The truck is still at the gate behind four white cars with their hazards on; its driver is out and arguing with one of them. Sirens on the freeway, close now. Two of the Goon Squad sit zip-tied to a forklift. Jenna is in the doorway, and she takes her grandfather's weight from Jake.
MANDI/hushed: I got him. Hotel. I got him.
// Mandi ends Act III in the cold storage's doorway holding her grandfather, having let Jake carry him (the bible's arc).
VICTOR: (pressing the book into Jake's hands) You keep it. You're good at carrying.
> Jake puts the book inside his jacket, against the ultrasound photograph.
@ 19:50 The sun is on the cranes.
> Then the grey sedan. It comes down the pier road the back way, past the robotaxis, no lights, no siren, and stops fifty yards off. Doug gets out alone. No partner. No radio. He looks at Victor in Ruiz's arms, and then at Jake's jacket.
DOUG/hushed: Hotel Guy.
// Jake could stay behind the patrol car with the team two minutes out. Doug wants the book, Doug has a gun, and Victor is between them. Jake walks away from Victor, out along the open dock toward the water, where Doug can see the jacket. Doug follows.
RUIZ/urgent: Sir! Where are you going?
JAKE: Get him warm, Mateo!
`);

// (C3.4, the climax: the fight at the water's edge talked through, each line at its second (gen.mjs FIGHT_AT))
scene('M13.fight', { title: 'Thirteen years', clock: '20:02', light: 'violent-dusk', where: 'water-edge', kind: 'fight' }, `
DOUG/angry: Come on, Hotel Guy. Show me thirteen years.
JAKE/urgent: I never played the fighting games, Doug!
DOUG: You're still standing. That's new.
JAKE: I learned from a cop.
DOUG/angry: Then you learned how to lose!
JAKE/shout: Not tonight!
`);

// (C3.4: the rain fight at the body shop talked through)
scene('M11.rainfight', { title: 'Easier', clock: '21:40', light: 'rain-night', where: 'body-shop', kind: 'fight' }, `
JAY: Stay down, Hotel. It's easier.
JAKE/urgent: Easier for who?
JAY: For me.
`);

scene('M13.edge', { title: 'The water\'s edge', clock: '20:00', light: 'violent-dusk', where: 'water-edge', kind: 'street' }, `
> Doug comes for Jake alone, with no partner, no radio and no one left to call. The pursuit ends at the water's edge: the end of a pier at the industrial waterfront, the sky behind the cranes the color of a burn.
> It is 8 p.m. On Junie's phone in Jake's hand, the news: Chief Che at a podium, grave and kind. Under him, Doug's own voice on the dispatch tapes, over and over: Four-David. Lost visual.
CHE: A single rogue detective who, for one week, let one black truck terrorize our city. Tonight he answers for it.
DOUG/hushed: Upstairs.
> On the same feed, Price lifts his pen as investigators walk onto the stage. The countdown reads 04:00:00.
DOUG: Give me the book, Jake.
JAKE: Okay. No.
DOUG*: Look at them. They'll throw a parade. Not one of them knows what it takes to keep a city from eating itself.
JAKE*: You didn't protect this city. You made it afraid of you.
DOUG*: It needed to be afraid of somebody!
// The fight is ugly, personal and short. Jake is the weaker man and already hurt. He wins by lasting.
`);

scene('M13.knees', { title: 'Ask me in thirteen years', clock: '20:06', light: 'violent-dusk', where: 'water-edge', kind: 'street' }, `
> It ends with Doug's pistol in Jake's hand and Doug on his knees on the wet boards, breathing hard.
JAKE/hushed: Breathe out slower than you breathe in, Doug. There you go.
DOUG*: Go ahead. It's what I'd do.
JAKE*: I know.
> Jake drops the gun into the Bay.
> Park and Ruiz arrive, and Ruiz puts on the handcuffs. Doug sees the bridge footage on Park's tablet.
PARK: Price is in cuffs at his own signing. And they're pulling the Chief's car over on the Embarcadero, with Wren Halloran's ledger on the warrant.
DOUG*: The car.
JAKE*: You were right about it. It can't judge.
DOUG*: No.
JAKE*: It just remembers.
> They lead him away. At the car door he turns.
DOUG*: Was it worth it, Hotel Guy?
> Jake looks at Dana, who is waiting beside Park.
JAKE*: Ask me in thirteen years.
// Doug is arrested. Price is detained at his own signing. Victor is rescued, and his book is in evidence. Do not imply that the city is fixed. One arrangement has been exposed by ordinary people who refused it, and the case will run for years.
`);

// ── Mission 14 ──
scene('M14.home', { title: 'Fifty-eight minutes', clock: '23:00', light: 'clear-night', where: 'jake-house', kind: 'cut', room: 'kitchen' }, `
> Jake is home with Dana. Park has taken their statements and told them the legal case will outlast the week. Victor is with his family, and Ruiz is cooperating. The kitchen at eleven at night: one lamp on, the ultrasound back on the refrigerator door where it was all along.
DANA*: Do you know what day it is?
> He looks at his phone. Fifty-eight minutes.
JAKE*: It doesn't matter. I'm staying here.
DANA*: You've been waiting thirteen years.
JAKE*: I've got something better to wait for now.
> She puts his hand on her stomach.
DANA*: Go. One night of peace. You earned it, and frankly so did I. Come home in the morning.
~ 0.8
JAKE: You're sure.
DANA/tease: I'm sure I'd like four hours of sleep without a man with cracked ribs breathing at the ceiling. Go.
`);

scene('M14.counter', { title: 'Perfect ones', clock: '23:12', light: 'clear-night', where: 'jake-house', kind: 'cut', room: 'kitchen' }, `
> On the way he stops at a neighborhood grocery, buys fresh vegetables, doubles back and leaves them on the kitchen counter. He comes inside this time.
DANA*: (laughing) Broccoli.
JAKE*: And avocados. Perfect ones.
DANA: How do you know?
JAKE/warm: I trusted somebody.
`);

scene('M14.drive', { title: 'Only a place again', clock: '23:20', light: 'clear-night', where: 'jakes-car', kind: 'drive' }, `
> The last drive is the reward. For the first time in the game Jake drives his own car, for himself, with no pursuit, no enemies and no objective but the road.
> He passes Reyes Market, the grille down but a new hand-lettered sign taped to it: OPENING SATURDAY. Under it, a white coat: Jenna, with Victor's arm through hers. She turns round, pushes her sunglasses up, and smiles, the only smile of the week.
MANDI/tease: Drive like you're angry at the road, Hotel.
> City Hall, the dome lit gold. The waterfront. The restaurant where he met Price, its tables stacked. Each one is only a place again.
VICTOR: (a voicemail) Avocado man. The store opens Saturday. You still owe me for the vegetables. I wrote it down.
> A text from Park: "Statement typed. It's five lines long."
// The fifth line. Park asked for it on Day Three.
`);

scene('N7.ritual', { title: 'Night Seven', clock: '23:56', light: 'clear-night', where: 'halcyon', kind: 'ritual' }, `
> The ritual is whole again: lobby, elevator, key card.
OCAMPO: Mr. Fourteen-twelve. How long now?
JAKE: Four minutes.
OCAMPO: Then what are you doing talking to me?
> The key card works the first time. The same room, the {PS} beside the television, the controller where he left it, the skyline in the window: clear tonight, every light on, the bridge lit end to end.
> Under his post four million strangers are asking whether he made it. He turns the phone face down and answers one call.
DANA*: Did you make it?
JAKE*: With four minutes.
DANA*: Enjoy your game, Dad.
// "Congratulations, Dad" was a threat on Night Three. This is the same word, given back as a gift.
JAKE*: I love you.
DANA*: We love you too.
> He sets the ultrasound photograph beside the screen. He hangs the DO NOT DISTURB sign on the door. He sits and picks up the controller.
> 00:00:03. 00:00:02. 00:00:01.
> The television lights his face. We never see the screen. Jake starts to smile. Then the absurdity of the whole week lands on him, and he laughs until he cannot stop.
> Fade to black. HOTEL WEEK. He waited 13 years to play {GTA}. He spent a week living it.
`);
