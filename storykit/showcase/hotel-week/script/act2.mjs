// Hotel Week, ACT II (Goonstown Story v2, C4): Days Three to Five (Mission 05 to Mission 10, Nights Three to Five). Notation: dsl.mjs.
// Written from HotelWeek/SCREENPLAY-V2-ACT2.md (its italic lines: what we see) and ACT2-LINES.csv (every spoken line, the words
// as voiced), by the C4 converter; the owner's answers of 4 Dec applied: the women in white take Dana (M07), the goose chase
// (M07-M09), the Kastell the women's car, Jenna for Mandi. Scene ids: the screenplay's, but R2.polk = M06.polk, R4.hijack =
// M07.hijack, R3.ram = M07.ram, R5.atm = M09.atm, D6.* = M10.hoang/M10.yard, ACT2.barks = M06.barks (a scene belongs to its unit).
import { scene } from './dsl.mjs';

scene('M05.wake', { title: "Rise and shine", clock: "07:50", light: "fog-morning", where: "room-1412", kind: "phone" }, `
> Jake wakes on top of the covers again, sunk into the mattress like a dropped spoon in a soufflé. Three messages from Dana: a broccoli floret held up like a trophy; "you didn't answer"; "call me tonight, it's important, not bad important". A voicemail. The countdown reads 112:10:00.
DOUG/warm: Rise and shine, Hotel Guy. Big day at City Hall. Wear a jacket.
JAKE/deadpan: I don't own a jacket. I own a hoodie that's been to a board meeting.
JAKE: Day three, chat. The bed is too soft. I'm not sleeping on it. I'm sleeping in it.
> The corridor. 1413's door is open; a housekeeper stacks towels. Jake looks in: an empty room, the twin of his.
JAKE: Fourteen-thirteen's still empty. Best neighbors I've ever had.
> The elevator chimes: three soft notes, the last a hair flat. From the ceiling speaker the lobby piano drifts up, and misses its note.
JAKE: Even the hallway gets the piano. He missed it again.
`);

scene('M05.lobby', { title: "Fur Coat, June", clock: "08:00", light: "morning", where: "halcyon", kind: "cut", room: "hotel-lobby" }, `
// Their second meeting. She said "Hotel" to him once, under the Folsom freeway, and walked off.
MANDI/deadpan: Fourteen-twelve.
OCAMPO: I'm afraid I can't give out room numbers, miss.
MANDI: The whole internet knows your room numbers. I'm being polite.
OCAMPO: Then I'll be polite back. No. Would you like a newspaper while you don't wait?
> The elevator chimes: the same three notes. Jake: hoodie, the room's terrible coffee, hotel slippers, hair losing the war.
MANDI: Hotel.
JAKE: ...Freeway lady.
MANDI: You're the guy who walked out of Reyes Market with the cameras under his arm.
JAKE/deadpan: That is a very specific way to say good morning.
MANDI: It's the only way I've got. Walk with me.
// She is already walking. He follows, because people do.
`);

scene('M05.curb', { title: "Three. Two.", clock: "08:04", light: "fog-morning", where: "halcyon", kind: "street" }, `
> Jake's Waymo glides in, dome turning, and a grey panel van slews across its nose. The Waymo stops perfectly. Two men in black knit masks get out: the short one hard and still, the enormous one cracking sunflower seeds.
ROBOTAXI: An obstruction is blocking the vehicle. Please wait inside the hotel.
KESSLER: Phone, Hotel Guy. Three. Two.
MANDI/deadpan: Cute.
> She moves before "one". Duke laughs the whole time, delighted to be hit.
DUKE/shout: CHAMP!
DUKE: Ohh, she's fast!
DUKE: Hah... okay, okay, ow.
DUKE: Ohhh, I like her! Champ! You got a bodyguard!
JAKE/urgent: She's not my... I met her yesterday! For four seconds!
MANDI: You drive. I don't drive when I'm busy.
> Jake looks down. He has lost a slipper in the scuffle and is standing on Geary in his hotel socks. She hasn't scuffed a heel.
JAKE: You just fought a man in those.
MANDI/deadpan: I fight in heels, Hotel. You drive in socks.
> A white MEGA 7 at the kerb: low, silent, all electric.
JAKE: Whose car is this?
MANDI: My best friend's. Don't scratch it, she'll invoice you.
`);

scene('M05.chase', { title: "Left", clock: "08:06", light: "fog-morning", where: "halcyon", kind: "chase" }, `
> In motion. Jake drives; Jenna leans out of the passenger window, coat flaring.
JAKE: It thinks you're Lucy.
MANDI: Everybody wants to be Lucy. Drive.
JAKE/urgent: Okay. Okay. Who are you?
MANDI: Left.
JAKE: That is not a name.
MANDI: It's an instruction. Left. The van's on us.
JAKE: Why are you helping me?
MANDI: I'm not helping you. I'm keeping you. Those men want your phone, and so do I, and I asked nicer.
JAKE: You did not ask nicer.
MANDI/deadpan: I didn't hit you.
JAKE: Chat, I've been carjacked by a woman in a fur coat. In June.
MANDI: It's not a fur coat. It's a personality.
MANDI: Tire.
MANDI: That's one.
JAKE/shout: You have a gun?
MANDI: I have a permit. From out of state.
JAKE: Is that valid here?
MANDI/deadpan: It's valid on tires.
MANDI: Hold it steady, Hotel.
MANDI: Nice.
JAKE: Okay. Okay. Where am I taking you?
MANDI: Where were you going?
JAKE: The hospital, Pine and Franklin. To see the man who got shot.
MANDI: Fourth floor.
JAKE: How do you know it's the fourth floor?
MANDI: They put the shot people on four. Everybody knows that.
JAKE: Nobody knows that.
MANDI: Drive, Hotel.
`);

scene('M05.victor', { title: "The avocado man", clock: "08:30", light: "morning", where: "hospital", kind: "cut", room: "hospital-room" }, `
> Victor propped up, his shoulder strapped, a crossword on the blanket he hasn't touched.
VICTOR: You're the avocado man.
JAKE: I'm the avocado man.
VICTOR: You should go and enjoy your vacation.
JAKE: People keep telling me that. What records, Mr. Reyes?
VICTOR: Every month a man comes. A security company. A "safety subscription". Four hundred. Then six. Then nine.
JAKE: And you paid.
VICTOR: I paid. And I wrote it down. Every payment, every name, every plate. Mine, and eleven other stores.
VICTOR: And a letter, every month, for the man the money went up to.
JAKE: What letter?
VICTOR/hushed: C.
JAKE: Where's the book now?
VICTOR: Where it was. Under the counter. With the package they took.
JAKE: They took it.
VICTOR: They took what I let them find.
JAKE: Do you trust the police?
VICTOR: Some of them.
JAKE: The officer who came after. Doug. He seemed...
> Victor turns his face to the window. The parking structure. A gull. The silence is the answer.
VICTOR: There's a girl down there in a white coat. In June.
JAKE: She drove me here. I don't actually know who she is.
VICTOR: Tell her to eat something.
JAKE: You know her?
VICTOR/hushed: Everybody knows that coat.
`);

scene('M05.corridor', { title: "Our grocer", clock: "08:52", light: "morning", where: "hospital", kind: "call" }, `
DOUG: How's our grocer?
JAKE: How do you know where I am?
DOUG: It's my job to know where my witness is. Come to City Hall. I want you to see how the sausage gets its permit.
JAKE: Is that an invitation?
DOUG/warm: It's a jacket occasion, Jake. Did you find a jacket?
`);

scene('M05.car', { title: "Morphine", clock: "08:56", light: "morning", where: "hospital", kind: "ride" }, `
MANDI: How was he?
JAKE: He said to tell the girl in the white coat to eat something.
MANDI/deadpan: Morphine.
JAKE: That's what I said.
`);

scene('M05.hearing', { title: "A better San Francisco", clock: "10:00", light: "marble", where: "city-hall", kind: "cut", room: "rotunda" }, `
> Two hundred on folding chairs. Among the uniforms by the wall stands a man with a heavy jaw and a scar through one eyebrow. Mercer. He looks at four hundred people and, for one second, at Jake.
CHAIR: The committee will hear public comment. Two minutes each, please, and I will hold you to it.
ROSA: I have a flower shop on Ellis, next to Reyes Market. I want my street safe. I also want to stop paying a man every month to tell me it's safe. Both things.
ADVOCATE: If you are buying safety from a private company, you need to know who checks that company. Right now the answer is the company.
CHAIR: Chief Che has asked to address the committee.
CHE: Thank you, Madam Chair. People want to walk to their cars without doing arithmetic.
CHE: So this morning I've asked Inspector Elena Park to review our task force, top to bottom.
CHE: Nobody in this city should have to wonder who watches the watchmen. We do. Breathe easy.
CHAIR: Mr. Price. Two minutes. And Supervisor Lam asks me to remind you the number is forty million a year.
PRICE: Nobody here wants to pay for safety twice. I don't either. But the alternative isn't free, it's fear. Fear is the most expensive thing a city can buy.
PRICE: And none of this happens without the men and women who do the work. Detective Doug, who coordinates our safety initiatives, and who, this week, was the first man through the door at Reyes Market.
`);

scene('M05.park', { title: "A fifth line", clock: "11:40", light: "marble", where: "city-hall", kind: "cut", room: "rotunda" }, `
PARK: Elena Park. I investigate things the department would rather I didn't. You were at Reyes Market.
JAKE: I already gave a statement. To Detective Doug.
PARK: I've read it. It's four lines long. If you remember a fifth, call me directly.
JAKE: Your Chief just announced you on television.
PARK: He did. Think about why a man tells the whole room where he's going to look.
JAKE: So everyone knows where not to stand.
PARK/deadpan: Call me with the fifth line.
> Across the rotunda Doug is watching, still smiling at a supervisor. Only his eyes change.
`);

scene('M06.ask', { title: "Come home", clock: "18:20", light: "golden", where: "halcyon", kind: "call" }, `
> Jenna drives one-handed. On her dash, a police-scanner app murmurs (PLANT: this is how Dispatch is heard from her car all act).
DANA: Come home tonight. We need to talk.
JAKE: Am I in trouble?
DANA/warm: Bring an appetite.
JAKE: That's what people say right before you're in trouble.
DANA: Then bring an appetite and a lawyer.
DANA: Whose engine is that? That's not a robot.
JAKE: A friend is driving me.
DANA: You don't have friends who drive. You have friends who send links.
MANDI/deadpan: He has one now.
DANA/warm: Bring her an appetite too.
`);

scene('M06.polk', { title: "Polk Street Drive-By", clock: "18:40", light: "dusk", where: "polk-block", kind: "chase" }, `
DISPATCH: All units, shots fired, Polk and Clay. Multiple storefronts. Black SUV, no plates.
MANDI: Switch.
JAKE: We're in traffic.
MANDI: We're at a light. Switch.
> Cut: they've swapped seats. Jake at the wheel in his socks. Ahead, the Kastell, and Duke's arm out of the window.
DUKE: Polk Street, champ! Shop local!
JAKE/shout: He's shooting the shops! Why is he shooting the shops?
MANDI: Look at the windows. Past due. Every one.
JAKE: That was a person's window!
MANDI: Tire. ... Tire. ... Run-flats.
JAKE: Is that bad?
MANDI/deadpan: It's expensive. I paid for them.
> The Kastell stops dead at the red at Pacific. It waits for the light. The driver's window comes down: Jay, unmasked, driving gloves, looking back at them in his mirror.
JAY/warm: Hi, Jenna.
> Jenna gets out. Heels into the glass. She walks into the middle of Polk with the neon on her and takes the sunglasses off.
MANDI: You never could wait for a green, Jay.
JAY/deadpan: Green.
> Two taps on the roof. Gone.
JAKE: You know him?
MANDI: Back home. He owes me rent.
JAKE: How much rent?
MANDI/deadpan: All of it.
> D4. A gloss-black unmarked coupe glides up: the twin of a car Jake hasn't bought yet. Doug is first on scene. He crouches in the glass and palms three brass casings into his coat while two uniforms string tape.
DOUG: Oakland beef, passing through. Nobody's hurt. Tape it, and let these people close up.
> He straightens and sees the white coat across the glass.
DOUG: That coat again.
MANDI: That badge again.
DOUG/warm: Hotel Guy. A crime scene every day this week. People are going to talk.
JAKE: I was going to dinner.
DOUG: Then go. Your wife's been cooking since five.
> Jake looks at him: how does he know that? The clock on the dash: 19:10. Forty minutes late.
`);

scene('M06.dinner', { title: "Thirteen more years", clock: "19:10", light: "golden", where: "jake-house", kind: "cut", room: "kitchen" }, `
> The table laid properly for once, a candle nobody needs yet, dinner forty minutes past its best. Dana at the stove with her back to him.
DANA: You're forty minutes late and you smell like broken glass.
JAKE: Polk Street was... there was a...
DANA: Sit. Eat the broccoli first, I'm watching.
JAKE: You're doing the voice.
DANA: What voice?
JAKE: The voice you do before you tell me something.
DANA: You look like you slept on a marshmallow.
JAKE: The hotel bed's too soft. I sink. I wake up at the bottom of it.
DANA/tease: Good. Then you'll come home.
// PLANT for M07.polk: "The bed's too soft. Like yours."
DANA: Explain to me how a man who took a week off to play a video game is spending it in police cars.
JAKE: Something is wrong with it, Dana. All of it. I can't prove it yet.
DANA: You can't fix everything you walk past.
JAKE: I didn't walk past it. I was buying your broccoli.
> She slides an ultrasound photograph across the table, face down, and turns it over with one finger.
JAKE: What am I looking at?
DANA: I was going to wait until your week was over. I wanted you to have it. Then you started coming home smelling like a patrol car.
JAKE: Dana.
DANA: I'm pregnant.
~ 1.2
> The fridge hums. A neighbor's sprinkler ticks across a lawn.
DANA: It's a boy.
> Jake cries. For a moment the city, the case and the countdown are gone.
JAKE: Thirteen years from now he'll be thirteen.
DANA: That's how it works, yes.
JAKE: No. He'll be old enough to play the next one with me.
DANA: That's the first thing you thought?
JAKE: It was the second. The first one didn't have words.
DANA/warm: Fourteen weeks. I've been counting.
// PLANT for M09.puzzle: "Fourteen weeks. Thirteen more years."
`);

scene('M06.video', { title: "Send it to me", clock: "19:50", light: "dusk", where: "jake-house", kind: "cut", room: "kitchen" }, `
JAKE: I'll cancel the hotel. Tonight. I'll check out, I'll come home, I'll...
DANA: You will not.
DANA: You waited thirteen years. I'm not going to be the reason you gave it up. Not this, not anything. That's not the deal we made.
DANA/warm: Just remember you've got passengers now.
> He shows her the four seconds. Chin on her fist.
DANA: Send it to me.
JAKE: Why?
DANA: Because you lose things. Send it.
> She freezes the frame and pinches it bigger. The jaw. The scar.
JAKE/hushed: I've seen him. City Hall. Today. He was standing behind Doug.
DANA: You call the inspector. Not him. Her.
DANA: And your Mr. Price. I read filings for a living, Jake. Give me one night with his.
// PLANT for M07.rule3: "Four buildings. I'm not in any of them." (and Act III's "four buildings")
> He uploads the clip to Park's evidence page: "Received 20:18". His phone lights: DOUG. For the first time, he lets it ring.
DOUG/warm: Jake. It's me. Call me back.
> Fade on the ultrasound between the plates.
`);

scene('M06.door', { title: "A getaway driver", clock: "20:05", light: "dusk", where: "jake-house", kind: "street" }, `
DANA: Who's in the coat?
JAKE: My driver.
DANA/deadpan: You have a driver.
MANDI: He has a getaway driver, ma'am.
DANA/hushed: I like her. I don't like that you need her.
// The game's most dangerous alliance, planted the night before it's tested: Dana sees Jenna; Jenna sees Dana. Tomorrow morning Dana is gone.
`);

scene('M06.tail', { title: "Engine on", clock: "20:12", light: "dusk", where: "jake-house", kind: "ride" }, `
MANDI: That car's been at the end of your block since we got here. Engine on. Nobody's looked at a phone.
JAKE: That's what Dana says about people who are watching you.
MANDI: Your wife's smart. Follow it.
JAKE: I'm following it. I'm following it at a respectful distance.
MANDI/deadpan: Respect him less.
`);

scene('M06.yard', { title: "Welcome to Goonstown", clock: "20:20", light: "dusk", where: "goon-yard", kind: "street" }, `
> A hand-painted sign on the fence, edited with spray paint: WELCOME TO GOONSTOWN. Duke steps out of the shed cracking seeds and pulls the mask down over his grin.
DUKE/shout: Ohh, it's the fur coat! Round one, let's go!
> On the last exchange she rips the mask off his head. He's delighted.
DUKE/shout: Hah! She took my mask! Somebody get my mask!
DUKE/warm: Champ! Nice driving Thursday! You took that ramp like a pro!
JAKE: Thursday.
MANDI: What happened Thursday?
JAKE: I chased him. For Doug. In Doug's car. He was in the van.
DUKE/warm: Best day of my month, champ.
`);

scene('M06.debut', { title: "I'm done sending boys", clock: "20:44", light: "dusk", where: "goon-yard", kind: "street" }, `
> Headlights swing into the yard: the grey panel van. Jay at the wheel, unmasked, gloves. It rolls in at walking pace and stops a foot from Jenna's knees. Behind her, out of the wrecks, Kessler steps forward with a tire iron.
JAY/deadpan: Kessler. Pull off. I'm done sending boys.
> Kessler stops. He doesn't count.
MANDI: Hi, Jay.
JAY: Jenna.
MANDI: Where's your big black car?
JAY: Not mine anymore.
> Jay taps the van's roof twice. And from the dark at the back of the yard, two taps answer: a gloved hand out of a window, on the roof of the black G-Wagon nobody has looked at all fight. The Kastell's headlights come on.
JAKE/hushed: Jenna. Was that there the whole fight?
MANDI: The whole fight.
> The Kastell rolls forward at walking pace. Its driver's window is down. The driver reads the sign on the fence, flat, like a teacher reading a name off a list.
WHITEOUT: Welcome. To. Goonstown. ... Two o's. Somebody's proud.
> Duke picks up his mask, and for once doesn't put it on. He backs behind a wreck.
DUKE/hushed: I'm gonna... I'm gonna go stand over here, champ.
> In the back window, a grin through the bottom hole of a white mask. She rolls her shoulders.
ROCKY/warm: Hi, Jenna.
> Jenna's hand stops halfway to her coat.
> The third one turns a coin across her knuckles, looking at Duke's split lip.
STITCH: That lip's three stitches. I'll put it on Jay's account.
> The Kastell glides past the MEGA 7, close enough to touch. In its side mirror the driver's mask looks back at Jake.
WHITEOUT: Tonight's a rehearsal.
> Gone into the dark under the freeway. Jay's van follows it out. Following.
> On the MEGA 7's hood, dead centre: one perfect avocado.
JAKE: Was that there before?
MANDI/hushed: No.
`);

scene('N3.ritual', { title: "Night Three", clock: "23:00", light: "lobby-bar", where: "halcyon", kind: "ritual" }, `
OCAMPO/hushed: Your friend's been here since nine.
DOUG: You didn't pick up.
JAKE: I was having dinner with my wife.
DOUG: Good. A man should. Sit.
DOUG: Is that what I think it is? Look at that. Congratulations, Dad.
JAKE: Thank you.
DOUG: Boy or girl?
JAKE: We're keeping that to ourselves.
DOUG: Sure. Family is private.
DOUG: This isn't, though. Somebody posted it. You, walking out of a crime scene with the cameras under your arm.
JAKE: You asked me to carry that.
DOUG: I know I did. I'm not threatening you, Jake. I'm explaining how this looks.
DOUG: Stay close to me and it looks like nothing. Tomorrow night some people want to meet you.
DOUG/warm: Get some sleep. It's a boy, by the way. I can always tell.
> Doug leaves forty percent. At the far end of the bar, sunglasses on at eleven at night, Jenna has been there the whole time.
MANDI/deadpan: He tipped forty percent. Nobody tips forty percent unless they own the bartender.
JAKE: He guessed the boy.
MANDI: He didn't guess, Hotel. Somebody told him.
JAKE: Nobody knows. Dana and me. That's it.
MANDI: And the clinic. And the clinic's computer. And whoever the clinic's computer talks to. Somebody always knows.
> The piano misses its note again.
MANDI: He misses the same note every time.
JAKE: Every night. Same song, same note. I've started waiting for it.
MANDI: That's how they get you. You start waiting for it.
> Upstairs. 1413's door is shut now, and on its handle hangs a DO NOT DISTURB sign: the same sign as the one that made him famous. Outside it, a room-service tray under a silver lid.
JAKE: Somebody next door copied my sign. Chat, I'm a trend.
> He checks the corridor both ways before he closes his own door. The countdown: 97:00:00.
`);

scene('M07.ride', { title: "One last ride", clock: "07:40", light: "morning", where: "halcyon", kind: "ride" }, `
// The owner's beat: "one last ride" is the cover. While Jake is in this car, Dana is taken. Every reassuring thing Doug says in this scene is happening at the same time as the thing it denies.
DOUG/warm: One last ride.
JAKE: I'm done riding, Doug.
DOUG: Mercer's in trouble. The young guy you saw at City Hall. He's about to do something stupid, and you have the wrong idea about him, about Reyes, about all of it.
DOUG: One night and I clear it up. I had a unit drive past your house, by the way. Twice. Dana's car was in the driveway. You're welcome.
> Jake gets in. Doug hands him a coffee.
DOUG: I stood in line twenty minutes for that.
> In motion. Doug drives slowly, windows up.
DOUG: Your friend in the coat is three cars back.
JAKE: She's not my friend. She's my driver.
DOUG: Everybody needs one.
DOUG: Twenty-two years. You know what I learned? The rules are written by people who never had to hold a neighborhood together with their hands.
JAKE: Who decides when holding it together becomes a crime?
DOUG: Usually someone who wasn't there.
JAKE: I was there. In the produce aisle.
DOUG: Drink your coffee.
`);

scene('M07.hijack', { title: "The Ironbay Hijack", clock: "08:05", light: "morning", where: "soma-building", kind: "chase" }, `
DISPATCH: All units, Ironbay Armored truck taken at Fourth and Brannan. Grey panel van escorting. Four-David, you're closest.
DOUG: Four-David. Rolling.
JAKE: That's the van. Doug, that's the van from Thursday!
DOUG: I see them, Jake. Seat belt.
THE VOICE: Detective. Don't catch them. Be seen.
DOUG/hushed: Understood.
JAKE: Understood what?
DOUG: Dispatch.
DISPATCH: Four-David, confirm your location.
DOUG: Fourth and King. Eyes on.
JAY/deadpan: You trying to catch me, Doug?
DOUG: Lane.
RUIZ: Four-David, Eleven-Adam. I can box him at Third. Say the word.
DOUG: Hold, Mateo. Civilians on the bridge.
JAKE: What civilians? There's nobody on the bridge.
DOUG: There's always somebody on a bridge, Jake.
JAKE/urgent: You're right next to it. You could just... you're RIGHT next to it!
DOUG: It weighs eleven tons, and I've got a witness in my passenger seat. Sit back.
JAKE: Chat, he's driving beside it. He's escorting it. Chat, are we escorting it?
DISPATCH: Four-David, say again your twenty.
JAY: Back off. Lights.
> The rail crossing at Mission Bay. The arms come down, the bells start, and a freight train fills the frame. The truck and the van are already over. Doug brakes, gently.
DOUG: Four-David. Lost visual. Train.
JAKE: You stopped for a train.
DOUG: Trains don't stop for me.
`);

scene('M07.taking', { title: "Dana says you're late", clock: "08:40", light: "morning", where: "soma-building", kind: "call" }, `
> The train is still going by. Jake's phone: DANA, FaceTime. Her photo: the broccoli floret.
JAKE/warm: Hey. You're up early, I was going to call you after...
> A white mask fills the screen.
ROCKY/warm: Hi, Hotel.
ROCKY/warm: Dana says you're late.
ROCKY: Say hi, Dana. One line. House rules.
DANA: Tell him I'm fine. They brought me breakfast. Avocado on toast, under a little silver lid.
ROCKY: That's your one.
OCAMPO: How long now?
WHITEOUT: Rule one. No badges. Except the one already in your car.
WHITEOUT: Phone on. Volume up. We'll call.
ROCKY: Bye, Hotel.
> The call ends. His wallpaper comes back: the broccoli.
~ 1.2
JAKE/hushed: Doug.
DOUG/hushed: I saw.
JAKE: That was Dana. That was my... they're in... that was Dana.
DOUG: I'll get every unit on it. You do exactly what I say.
JAKE: "Except the one already in your car." How do they know you're in my car?
DOUG: Because they're good, Jake. So we're going to be better.
`);

scene('M07.leash', { title: "A leash with a speaker on it", clock: "08:44", light: "morning", where: "soma-building", kind: "street" }, `
> The white MEGA 7 pulls up alongside, window down.
MANDI: I just watched him not catch a truck for nine minutes. Get in.
DOUG: Miss. Good. He needs a driver, and I need him on a radio.
> He presses a handheld police radio into Jake's hand.
DOUG: Channel nine. Nobody else is on it. I'm going to the house. I say go, you go.
MANDI/deadpan: He's giving you a leash with a speaker on it.
JAKE: They have my wife, Jenna.
> She looks at him over the sunglasses. She opens the door.
MANDI: Then stop standing in the road.
`);

scene('M07.replay', { title: "Paid twice", clock: "08:46", light: "morning", where: "soma-building", kind: "ride" }, `
> Jake mirrors the recording to the MEGA 7's screen. Jenna stops it on the grin in the bottom hole of the mask.
JAKE: I screen-record everything. It's a streamer thing.
MANDI: Ponytail? Grins like she's getting paid twice?
JAKE: You know her?
MANDI: From back home. Everybody on my block knew her. Jay found her. Of course Jay found her.
JAKE: Avocado. A silver lid. Dana doesn't say things for no reason. She's telling me something.
DOUG: Hotel Guy. I'm at your house. Door's shut, no struggle. Her keys are on the hook. Her tea's still warm.
JAKE: Her keys?
DOUG: She walked out, Jake. Somebody walked her out. Units have the black SUV from Polk northbound on the Embarcadero. Ferry Building. Six minutes. Go.
MANDI: He talks over her.
JAKE: The Ferry Building does brunch. Silver lids. That could be...
MANDI: Could be.
`);

scene('M07.sixmin', { title: "Six minutes", clock: "08:48", light: "fog-morning", where: "soma-building", kind: "ride" }, `
JAKE: Six minutes. Mission Bay to the Ferry Building in six minutes.
MANDI: You signal for every lane change.
JAKE: It's the law.
MANDI/deadpan: It's a rumor.
JAKE: Who takes a pregnant woman? Who does that?
MANDI/hushed: People who want you to drive exactly like this.
DOUG: Hotel Guy, status.
JAKE: Two minutes out.
DOUG: Stay on the Embarcadero. Don't take Third.
MANDI: Take Third.
JAKE: He said don't take Third.
MANDI: That's why.
JAKE: Sorry! Sorry! Sorry!
MANDI: Don't brake. Never brake.
`);

scene('M07.ram', { title: "Embarcadero Ram", clock: "08:56", light: "fog-morning", where: "bakery-embarcadero", kind: "chase" }, `
ROCKY/warm: Farmers' market! I love a farmers' market!
DUKE/scared: Rocky. Rocky, those are strollers.
ROCKY: Then hold on, Dukey.
DUKE: I want to get out.
DISPATCH: All units, vehicle driving at pedestrians, Embarcadero at Market. Ferry Building.
MANDI: He's going for the stalls. Cut him off. Put him in the pile.
JAKE: Put him in the... how do I put a car in a pile?
MANDI: Hit him where it's expensive.
MANDI: Hit him.
ROCKY: Again, Jaaake! Again!
JAKE: That's a produce truck! I'm sorry, produce truck!
> Success: the Kastell is wedged nose-in between a produce truck and two cabs, a hundred feet short of the stalls. Two taps on the roof from inside. Rocky reverses out with a scream of metal and they're gone up Market.
DUKE: Champ! Tell her to let me OUT!
> On the hood of a parked hatchback by the stalls: a white cake box with a bakery ribbon. From inside: tick, tick, tick.
JAKE: Jenna. There's a box. It's ticking. Why is it ticking?
> Jenna lifts the lid with one finger. A cheap kitchen timer shaped like a tomato, ticking down. Beside it, one perfect avocado.
> Ding.
~ 1.0
MANDI/deadpan: It's a timer.
JAKE: It's a TIMER.
MANDI: It's a joke. She wants you to know she's funny.
JAKE/hushed: It's ripe. It's perfect.
> Across the plaza the phones are up: dozens, all on the man holding an avocado beside a dented white MEGA 7. (FEED, set-piece only: "HOTEL GUY AT THE FERRY BUILDING???", "why is he holding an avocado", "bro is at EVERY crime scene")
`);

scene('M07.lucy', { title: "The other door", clock: "09:08", light: "fog-morning", where: "bakery-embarcadero", kind: "call" }, `
LUCY: Two things. The door. And the other door.
MANDI: There were men.
LUCY: There are always men, babe. And the car tells me where it's been. Stop taking it to crime scenes.
MANDI: Then stop lending it to me.
LUCY: Never.
// T2 plant kept alive: the car tells Lucy where it's been. (And somebody else.)
`);

scene('M07.park', { title: "Ninety seconds", clock: "09:12", light: "morning", where: "bakery-embarcadero", kind: "cut", room: "bakery" }, `
> Park in the doorway with a paper cup and a manila folder. She has watched the whole thing.
PARK: Jake. Sit for ninety seconds. You're the most filmed man on the Embarcadero.
> She lays out photographs of the task force like a hand of cards. He puts his finger on Ray Mercer.
PARK: That's a good identification. It isn't a case.
JAKE: I watched him shoot a man.
PARK: And his lawyer will say you watched for four seconds, over a produce bin. I need it to stand next to something that can't be cross-examined.
JAKE: Does Doug know you're looking?
PARK: He knows someone's asking questions. Last night he showed you a photograph. That's a man checking whether you'll fold. Don't get in his car again.
> He got out of it an hour ago. He doesn't say so.
JAKE: What if he doesn't ask?
PARK: He always asks. That's how he keeps his hands clean.
JAKE: You want a pastry? You've been looking at that croissant like it owes you money.
PARK: I don't eat on duty.
JAKE: Are you on duty?
PARK: Not officially. That's why I'm so careful.
PARK: Where's Dana this morning?
JAKE: Her sister's.
PARK: Okay.
> His phone lights on the table: a photo from DANA, taken across the plaza thirty seconds ago. Jake and Park, at this table. Rule one.
JAKE: I have to go.
PARK: Jake.
> At the kerb the MEGA 7, engine on. Park and Jenna look at each other through the windshield.
PARK: Does your driver have a name?
MANDI: Not for you.
PARK/deadpan: Good. Keep it that way. Names end up in logs.
`);

scene('M07.polk', { title: "Rule two", clock: "10:30", light: "overcast", where: "polk-block", kind: "chase" }, `
ANCHOR/warm: The internet's favorite hotel guest was spotted at the Ferry Building this morning, minutes after a black SUV drove into the farmers' market. He was holding, of all things, an avocado.
DOUG: Hotel Guy. Patrol has the black SUV on Polk, northbound from Sutter. Go.
> Jake's phone, on the dash mount: DANA, FaceTime. A white mask, a gloved hand, the phone moving. Whiteout. She reads.
WHITEOUT: Rule two. Polk Street. Tow-away, seven to nine. Two-hour parking, nine to six.
WHITEOUT: Look in the window you broke last night.
JAKE: I didn't break any...
> The mannequin. The coat.
JAKE/hushed: That's her coat.
WHITEOUT: Dana. One.
DANA: The bed's too soft. Like yours.
WHITEOUT: Rule two, part two. Catch us.
> Down the block, the Kastell pulls out of a two-hour space. It signals.
WHITEOUT: Stop. ... Stop. ... Ped crossing. ... Yield.
JAKE: She's reading the signs. She's reading them to me.
MANDI: She's telling you she has time.
ROCKY: Go faster, Jaaake.
MANDI: Tire. ... Run-flats. Of course.
MANDI: Forget the tires. Get me next to her.
JAKE: Next to her? She's doing twenty-five!
MANDI: Then do twenty-five. Beside her. Hold it.
JAKE: Chat, I'm losing a car chase to someone doing the speed limit.
MANDI: Too far. Again.
MANDI: Hold it. Hold it. Don't you dare brake.
MANDI: Two masks. And a paper plate taped in the back window. Got it.
WHITEOUT: Smile, Rocky. We're being filmed.
ROCKY/warm: Hi, Jenna!
MANDI: Nothing. Tinted glass and my own face.
WHITEOUT: Car wash. Exit only. ... Enter anyway.
> The Kastell rolls into an automatic car wash. Jake follows. Brushes, foam, a wall of soap on the windshield. When they come out of the dryer, the Kastell is gone. The attendant waves them through: PAID. On the drying belt, one avocado.
MANDI/deadpan: She paid for our wash.
JAKE: Somebody always pays up front.
// 'polkClip': if true, the clip of two masks and the paper tag is on Jenna's phone. Act III: Jake shows it to Park (it ties the women to the Kastell from R3 and Polk). Doug never learns it exists in Act II.
`);

scene('M07.lombard', { title: "Soft beds", clock: "11:20", light: "overcast", where: "polk-block", kind: "ride" }, `
DOUG: Hotel Guy, what did she say? The wife. What did she say?
JAKE: "The bed's too soft. Like yours."
DOUG: Soft beds. Motels. Lombard's all motels. I've got units on the strip now. Go.
> The empty kerb. The VACANCY sign. Jenna looks up Lombard, and down it.
DOUG: Units are clearing the rooms now, Hotel Guy. Stand by.
MANDI/hushed: Liar.
`);

scene('M07.rule3', { title: "Rule three", clock: "18:30", light: "golden", where: "polk-block", kind: "call" }, `
> (18:30 Seven hours of driving past motels. Nothing.)
STITCH: Hello, Jake. I'm the one who checks on her. One-eighteen over seventy-six. Better than yours, probably.
STITCH: She's eaten. She's been rude to all three of us. I'm told that's normal.
STITCH: Her phone has a video on it. Four seconds. I haven't deleted it. Yet.
WHITEOUT: Rule three. Glass house, Sea Cliff. Eight o'clock. Drink what you're handed.
JAKE: What's in it?
STITCH: Something that makes you honest. Then something that makes you sleep.
JAKE/angry: What do you WANT?
WHITEOUT: You, on camera. Every rule puts you on somebody's phone. By Tuesday you'll be the most filmed man in the Yay Area.
WHITEOUT: Dana. One.
DANA: I read his filings, Jake. Four buildings. I'm not in any of them.
STITCH: Eighty minutes, Jake. I'm counting.
> Gone.
JAKE: Four buildings. Price's buildings. She's not in them. She looked him up last night. She told me she would.
DOUG: Hotel Guy. I heard. Price has four properties; I'll have units on every one of them tonight. You go to the party. You do what they say.
MANDI: He wants you at the party.
JAKE: THEY want me at the party.
MANDI: Same party.
`);

scene('M07.seacliff', { title: "Same party", clock: "19:30", light: "golden", where: "glass-house", kind: "ride" }, `
MANDI: You're going to drink it.
JAKE: They have my wife.
MANDI: Then I'll be outside. In the dark. Engine on.
JAKE: What if it's poison?
MANDI: Then they'd have said "drink this." They said "drink what you're handed." They want somebody to hand it to you.
JAKE: Who?
MANDI: Who's been handing you coffee all week?
~ 1.0
JAKE: Doug's on our side.
MANDI/deadpan: Doug's on Doug's side. Fix your collar.
`);

scene('M08.reception', { title: "The glass house", clock: "20:00", light: "dusk-bay", where: "glass-house", kind: "cut", room: "glass-house" }, `
> Donors, contractors, officials, off-duty police. A string trio. Doug meets him at the door as if he'd been invited by a friend.
DOUG: Everyone, this is Jake. Technology entrepreneur. He wants to understand public safety.
JAKE: I really just want to understand the canapes.
PRICE: Jake. You came. Doug said you might be... reluctant.
JAKE: Doug says a lot of things.
PRICE/warm: He does. And most of them come true.
> A waiter. Doug takes two glasses and hands one to Jake without looking at him. Jake's phone buzzes once in his pocket: a photo of a tomato-shaped kitchen timer. He looks at the glass. He looks at Doug.
JAKE: To public safety.
DOUG/warm: To it.
> (20:30 The light in the room slides a few degrees, then a few more.)
JAKE: Is it hot in here? It's hot in here. Is the floor... is the floor supposed to do that?
`);

scene('M08.terrace', { title: "Three voices", clock: "20:50", light: "dusk-bay", where: "glass-house", kind: "cut", room: "glass-house" }, `
MERCER: He looked right at me, Doug. The hotel guy. At City Hall he looked right at me.
DOUG: He looked at four hundred people. It's being managed.
MERCER: I shot a grocer!
PRICE: Keep your voice down. I paid for a conversation with that old man. A conversation.
PRICE: I got a shooting on the evening news the same week as my contract.
DOUG: And I got there in ninety seconds, and I've had the only witness in my passenger seat for four days. Nolan. Ray. It's being managed.
PRICE: Then manage it before the signing. After that I don't know either of...
THE VOICE: Nolan. Breathe out slower than you breathe in.
THE VOICE: Detective. The witness is behind the curtain on your left. He has been for a minute and a half. The house cameras are very good.
JAKE/hushed: Two Dougs. There's... there's two Dougs.
`);

scene('M08.door', { title: "There's two of you", clock: "20:58", light: "dusk-bay", where: "glass-house", kind: "cut", room: "glass-house" }, `
MERCER: You're him. Why are you looking at me like that?
JAKE: I'm not. There's two of you.
MERCER: What did you hear?
MERCER/urgent: It wasn't supposed to... you don't know what he's like. Just tell me what you heard. Just tell me!
JAKE: I didn't hear anything! I was looking at the water!
JAKE: Okay, I heard a little!
JAKE: Chat! If I die, it was the guy in the nice shoes!
`);

scene('M08.fight', { title: 'The door', clock: '20:58', light: 'dusk-bay', where: 'glass-house', kind: 'fight' }, `
JAKE/urgent: I didn't hear anything! I was looking at the water!
JAKE/urgent: Okay, I heard a little!
JAKE/shout: Chat! If I die, it was the guy in the nice shoes!
`);

scene('M08.escape', { title: "Stopping for a red light", clock: "21:08", light: "blue-hour", where: "robotaxi", kind: "taxi" }, `
ROBOTAXI: Please fasten your seat belt.
JAKE: Go. Go! He has a gun!
ROBOTAXI: Stopping for a red light.
JAKE: It's red for everybody! It's red for HIM!
ROBOTAXI: For your safety, please remain seated.
ROBOTAXI: A vehicle is following closely. Driving cautiously.
JAKE: Don't drive cautiously! Drive... incautiously! Chat! Chat, tell it to drive incautiously!
`);

scene('M08.ditch', { title: "The ditch", clock: "21:12", light: "blue-hour", where: "ditch", kind: "street", note: "the Act II bonus set piece: the robotaxi stopped at the red, Mercer on foot, Jenna's white car through his" }, `
MERCER/urgent: Just talk to me! Hotel Guy! I only want to talk!
> From the cross street, the white MEGA 7, no lights, at full boost, T-bones Mercer's empty car into the crosswalk. Mercer dives. Glass rains on the Waymo's hood.
ROBOTAXI: An incident has occurred nearby. Please remain calm.
MANDI: Hotel. Get in the car.
JAKE: I'm in a car.
MANDI/deadpan: Get in a car that commits crimes.
JAKE/urgent: App. App, pull over. Pull over!
ROBOTAXI: Pulling over. Please wait for traffic to pass.
MANDI: I am traffic.
> Jake falls out of one car and into the other.
ROBOTAXI: Your trip has ended. Thank you for riding. Remember your belongings.
`);

scene('M08.getaway', { title: "A car that commits crimes", clock: "21:14", light: "blue-hour", where: "halcyon", kind: "ride" }, `
JAKE/hushed: I left my belongings. I think I left my legs.
MANDI: Talk to me. What did you hear?
JAKE: Price. And Mercer. And Doug. And another Doug.
MANDI: There's one Doug.
JAKE: There was a Doug in a phone. A softer Doug. He told Price to breathe. He knew where I was standing.
MANDI: Did you get it?
JAKE: I got forty seconds of my shoe. It's a good shoe. It's a really good shoe, Jenna.
JAKE: They made me drink it. They knew he'd hand it to me.
MANDI: Who handed it to you, Hotel?
JAKE: ...Doug.
MANDI: Say that again tomorrow, when you're sober.
MANDI: Where do you want to go?
JAKE: Home. No. Not home, they know home. The hotel. Fourteen-twelve. Nobody gets past Ocampo.
MANDI: That's the first place they'll look.
JAKE: Okay.
MANDI/deadpan: Don't "okay" me, Hotel. I've known you two days and I already know what that word means.
// Dramatic irony for the replay: "The hotel. Fourteen-twelve." Dana is on the other side of its wall.
`);

scene('M08.curb', { title: "A lot of coat for June", clock: "21:30", light: "blue-hour", where: "halcyon", kind: "street" }, `
> Doug's black coupe is already there. Doug leans on it as if he's been there an hour.
DOUG/warm: There he is. Thank you, miss. I'll take it from here. Police.
MANDI: He's with me.
DOUG: He's with the department, ma'am. Everybody is, eventually. That's a lot of coat for June.
MANDI/deadpan: That's a lot of badge for a Saturday.
DOUG: You've got a man's car on your bumper. Want me to take a look at it, or do you want to drive away while I don't?
JAKE/hushed: Go. Jenna. Go.
> She goes. At the corner she says his plate out loud, once, to memorise it.
`);

scene('N4.ritual', { title: "Night Four", clock: "01:00", light: "late-night-smear", where: "halcyon", kind: "ritual" }, `
> (01:00 He has lost three hours. The phone says 01:00. The last time he looked it said 21:44.)
OCAMPO: Mr. Fourteen-twelve? How long...
> Ocampo stops. He doesn't finish. He looks down at his desk.
> The corridor. 1413's sign. The TV behind its door.
JAKE: My neighbors are watching me on TV.
DOUG: Everybody's watching you, Hotel Guy.
DOUG: There he is. Easy. Easy, Hotel Guy. I got you.
JAKE: You... the coffee...
DOUG: You had a big night. Let's get you horizontal.
> Black. Fragments: Doug holding Jake's phone to Jake's face to unlock it. Doug's thumb on the screen. A glass of water on the nightstand.
DOUG/hushed: Sorry, Hotel Guy. Sir wants it clean.
> The door closes softly. In the corridor Doug stands for a moment between 1412 and 1413. Then he walks to the elevator. The chime.
`);

scene('M09.note', { title: "Hydrate", clock: "09:00", light: "overcast", where: "room-1412", kind: "explore" }, `
JAKE/hushed: "Hydrate. D."
JAKE: Okay. Okay. Where's... where is it. Where is it.
> Forty-one missed calls. The robbery video is gone from his phone, gone from his cloud. He sees the tray. He lifts the lid.
JAKE/hushed: I didn't order room service.
JAKE: "Under a little silver lid."
// The FT1 clue lands on the right object and the wrong conclusion: he reads it as "they can get into my room", not "she's in this building".
`);

scene('M09.news', { title: "A wanted man", clock: "09:08", light: "overcast-glare", where: "room-1412", kind: "cut", room: "hotel-room" }, `
ANCHOR: The man the internet calls Hotel Guy is now at the center of an investigation into a string of Tenderloin robberies.
ANCHOR: Here he is leaving Reyes Market, minutes after the shooting, with the store's security recorder under his arm.
ANCHOR: Here, on Hyde Street, holding what appears to be an envelope of cash. Here, at a waterfront warehouse, signaling with a car horn.
ANCHOR: And here, at the wheel of a police vehicle during a high-speed chase in SoMa.
ANCHOR: Here, at the Ferry Building, minutes after a black SUV drove into the farmers' market. And here on Polk Street, at a window shot out the night before.
ANCHOR: And last night, at a private reception, swinging at an off-duty officer before falling into a car. Sources say he was intoxicated.
ANCHOR: Residents have a name for the crew in the black SUV: the Goon Squad. Police are calling it a task-force matter.
`);

scene('M09.doug', { title: "How's the head", clock: "09:20", light: "overcast", where: "room-1412", kind: "call" }, `
DOUG: How's the head?
JAKE: You drugged me.
DOUG: You had a coffee and three champagnes at a party where sixty people watched you fall into a caterer. I told you how it would look. Now it looks.
JAKE: Are you threatening me?
DOUG: I'm the only one in this city who isn't. You're famous, Jake. That's why you're still breathing.
DOUG: It's also why nobody will believe a word you say. Stay close to me and I walk you through it.
JAKE: Somebody sent an avocado to my room. Under a silver lid. She said silver lid, Doug. She's in a hotel.
DOUG: There are two hundred hotels in this city, Jake. I'll have units call every front desk. Keep the radio on.
`);

scene('M09.park', { title: "With a time on it", clock: "09:24", light: "overcast", where: "room-1412", kind: "call" }, `
PARK: Don't take anything, not even an aspirin. There's a clinic on Post Street and I've called ahead. I want your blood drawn and logged within the hour, with a time on it.
JAKE: It'll show I was high.
PARK: It'll show what he gave you and roughly when. A hotel camera has you sober at five o'clock and in his car at five-oh-two. Let the numbers talk.
PARK: And the clip you uploaded is gone from the evidence portal. Someone with a login pulled it.
JAKE: He wiped my phone too.
PARK: Then we have my notes and your memory. Don't run, don't delete anything, and don't talk to his people.
`);

scene('M09.post', { title: "Where the exits are", clock: "09:40", light: "overcast", where: "post-clinic", kind: "ride" }, `
MANDI: Post Street. Two minutes. I'll wait in the car.
JAKE: You always wait in the car.
MANDI/deadpan: The car's where the exits are.
MANDI/deadpan: Two minutes. I'm counting.
JAKE: Count slow. Everybody in there has seen the news.
MANDI/deadpan: Then smile. Wanted men never smile.
> The clinic. A nurse looks at Jake, at the television, back at Jake. She draws his blood anyway and writes the time on the label in big careful numbers: 09:51.
JAKE: She wrote the time on the label. Nine fifty-one. Big careful numbers.
`);

scene('M09.atm', { title: "The ATM Rip", clock: "10:15", light: "overcast", where: "larkin_eddy", kind: "chase" }, `
DOUG: Hotel Guy. Bayline Credit Union, Larkin and Geary. Somebody saw a pregnant woman in a black SUV. Two minutes.
KESSLER: Three. Two.
DUKE: It's snowing, champ! It's snowing money!
JAKE: She's not in it. She's never where he says.
MANDI: There's a black one. Take it.
DISPATCH: All units, robbery in progress, Larkin and Geary. Witnesses report the man known as Hotel Guy at the scene.
JAKE/shout: I'm AT the scene because he SENT me to the scene!
> HEAT climbs. In the mirror: the gloss-black coupe, grille lights going, coming for Jake.
DOUG: Hotel Guy. I have to be seen chasing you. Make it look good.
JAKE: You're chasing ME?
DOUG: I'm chasing a wanted man in a white sedan. Keep the black one in front of you, and I'll keep you in front of me.
MANDI: Three cars. He's the only one not trying to catch anybody.
ROCKY: Three cars, Jaaake! It's a parade!
JAKE: Chat, I'm being chased by a cop while I chase a robbery I'm being blamed for. Normal Sunday.
DOUG: Four-David. Lost visual.
ANCHOR: Breaking now: the man known online as Hotel Guy seen at an ATM robbery in the Tenderloin.
MANDI/deadpan: You're trending.
JAKE: I'm always trending. I'm trending down.
`);

scene('M09.rule4', { title: "Rule four", clock: "10:58", light: "overcast", where: "post-clinic", kind: "call" }, `
WHITEOUT: Rule four. Buy her some avocados. You know where. Twenty minutes.
`);

scene('M09.tomarket', { title: "Closest", clock: "11:20", light: "overcast", where: "lucy-sedan", kind: "ride" }, `
JAKE: You drive like you're angry at the road.
MANDI/deadpan: I'm angry at everything. The road's just closest.
JAKE: Where are we going?
MANDI: Reyes Market. Somebody there still owes me a hug.
`);

scene('M09.market', { title: "Family emergency", clock: "11:30", light: "overcast", where: "reyes-market", kind: "street" }, `
> The grille is down. A hand-written sign, CLOSED · FAMILY EMERGENCY, already curling.
JAKE: He never came home from the hospital. Rosa says two men in a gray van took him, and he walked to it on his own feet.
> Jenna crouches, takes a key ring out of the coat, and opens the padlock.
JAKE: Why do you have a key?
MANDI: Because I'm the family emergency.
ROSA/warm: Jenna? Oh, Jenna. You came.
MANDI: Hi, Rosa.
ROSA/tease: You look like your mother. You dress like your grandfather's bad side.
JAKE: Your grandfather.
MANDI: Victor Reyes. He taught me to pick an avocado by the weight and a man by his hands.
MANDI: Yours were shaking in that photo, Hotel. Carrying his cameras out to a cop car.
JAKE: You thought I was one of them.
MANDI/deadpan: I thought you were dirty or stupid. Three days in a car with you, I've narrowed it down.
JAKE: And?
MANDI: You're still alive. Dirty people get looked after.
JAKE: Why didn't you just tell me?
MANDI/deadpan: Because the last man I told everything to bet my rent on a duck.
> Jake looks at the produce bins. Avocados. He doesn't need a rule to tell him which ones.
JAKE: They took your grandfather and my wife in the same week.
MANDI: This city has a type.
ROSA: That one. That's the van. The blue sticker.
> A grey van idles at the corner of Ellis, a blue port permit on its windshield. Behind it, the Kastell. Two taps. They pull away slow, daring them.
MANDI: Keys, Hotel.
JAKE: You drive.
MANDI: I'm busy.
`);

scene('M09.jump', { title: "The Hyde Street Jump", clock: "11:40", light: "overcast", where: "hyde-filbert", kind: "ride", note: "the Act II set piece: Jake drives Lucy's car, Jenna works the window; the van leads, two Goon cars behind" }, `
> In motion. The grey van, and the Kastell behind it: Rocky driving, Duke in the window. Jake drives; Jenna works the window.
JAKE/urgent: They're splitting! The van's going up the hill, the car's coming round behind us!
MANDI: The van has the book. The van knows where my grandfather is. Stay on the van.
DUKE/shout: Champ! Twice in one week! Nice driving Thursday!
JAKE: How does he know I was driving on Thursday?
MANDI/deadpan: Ask him after. Left.
JAKE/scared: That's Hyde Street. Hyde Street is basically a wall.
MANDI: Then climb it.
JAKE/scared: There's a cable car!
MANDI: Then go over it.
JAKE/shout: Nobody goes over a cable car!
MANDI: Hotel. Thirteen years. Show me.
> Boost. The crest at Filbert. Air. Two rounds into the Kastell's front tire in mid-air. The run-flat lets go. It lands nose-first and cartwheels into the parked cars at the bottom. Parts everywhere. No fire.
JAKE/shout: Clip that! Somebody clip that!
MANDI/deadpan: Your chat isn't here, Hotel.
JAKE: My chat is always here.
> Rocky climbs out of the wreck's driver's window, unhurt, rolling her shoulders. A BLUE Oaktown coupe slides up to the kerb: Jay at the wheel. He doesn't look at the wreck.
JAY/deadpan: In.
ROCKY/warm: You were following us, Jay.
JAY: I drive the car behind the car.
DUKE: Since when do you have a car? Jay. Since when do you have a CAR?
> Duke squeezes in. Two taps from the back seat, Rocky's, not Jay's. Gone. The blue coupe's first appearance on screen.
MANDI: That's one.
JAKE: That was the black car. That was THE black car.
MANDI/deadpan: Now it's a black couch.
> Down Hyde to the water, after the van. The port gate at Pier 45 rolls open for the blue permit and closes on the MEGA 7's bumper.
MANDI: Piers. A hundred buildings with no windows.
JAKE: We'll find him.
MANDI/hushed: Don't say "we" like a man who's going home tonight.
> The car's screen flickers. A banner they've never seen slides up: PARTNER ACCESS · OFFICE OF THE CHIEF · LIVE.
`);

scene('M09.navarro', { title: "Navarro", clock: "11:52", light: "overcast", where: "port-gate", kind: "call" }, `
MANDI/hushed: Navarro.
LUCY/hushed: Babe. I can't talk.
MANDI: Your car has a friend. Every time I park, men in masks show up like it's brunch. Three days.
LUCY: Two things. One: get out of the car. Two: don't touch the module.
THE VOICE: Ms. Navarro. Take your call. We'll wait.
> Jake goes very still. He knows that voice from somewhere.
LUCY/warm: I'll call you back. Trust me.
MANDI/deadpan: That's what people say right before you're in trouble.
`);

scene('M09.fuse', { title: "The fuse", clock: "11:54", light: "overcast", where: "port-gate", kind: "street" }, `
> She reaches under the dash and rips out the fleet fuse. The screen dies.
JAKE: Who was that? In the room with her.
MANDI: Her client.
JAKE: He sounded like a weighted blanket.
`);

scene('M09.puzzle', { title: "Rule five", clock: "12:05", light: "overcast", where: "port-gate", kind: "call" }, `
WHITEOUT: Rule five. No rule.
ROCKY: She's never done that before.
WHITEOUT: Dana's going to tell you where she is. Listen carefully. Dana. One.
~ 2.0
> Dana doesn't speak. She looks slightly past the lens, toward the door. Listening. Under the call, faint: a hum, climbing.
ROCKY/warm: Today, Dana.
DANA: Fourteen weeks, Jake. Thirteen more years. I'm counting.
> The chime. Clean, in the gap she left. Stitch's mask turns to the door, a second too late.
WHITEOUT: Bye, Hotel.
> PLAYER-ONLY CUTAWAY, inside the room. The call is over. Dana sips her tea.
STITCH/hushed: You waited for the elevator.
DANA: I was counting.
STITCH: Next time, I hold the phone.
> Back in the MEGA 7. Jake replays the recording.
JAKE: Fourteen weeks. She's fourteen weeks. And thirteen years, that's my thing, that's the game thing...
MANDI: She doesn't waste words.
JAKE: She has never wasted a word in her life.
MANDI: Then it's numbers. Fourteen. Thirteen.
DOUG: Hotel Guy, I heard her. Fourteen, thirteen. Pier Fourteen. Price leases cold storage on Fourteen. That's a Price building.
JAKE: She said she's not in his buildings.
DOUG: She's scared, Jake. She's saying what they let her say. Pier Fourteen. I'll meet you.
MANDI: No.
JAKE: Jenna.
MANDI: Count it, Hotel. Embarcadero, a timer. Polk, a coat. Lombard, not one cop. Every time she talks, he talks over her. And every time he talks, we find an avocado.
~ 1.0
// BRANCH A ('chimeFound'): the player tapped the chime.
JAKE: That chime. Why do I know that chime?
JAKE/hushed: The Clift. That's the Clift's elevator.
MANDI: Your hotel.
JAKE: Ocampo. It's Fourteen-twelve. Anybody staying next door to me?
OCAMPO: Mr. Fourteen-twelve. I'm on days today. Let me look.
> BRANCH A cut-in: the register screen. 1413 · MEGA CORP BLOCK · VIP · PRIVACY REQUESTED. Ocampo's eyes go to it, then away. A thumb touches the envelope in his waistcoat.
OCAMPO: That's a company block. Your company's, I think. The guest asked for privacy, and I'm not to say. I'm sorry.
JAKE: Ocampo, who's in fourteen-thir...
> BRANCH A: call waiting. DANA, FaceTime. He switches before he can think.
WHITEOUT: Rule five, part two. Fourteenth and Mission, under the freeway. There's a screen. She'll be on it, live.
WHITEOUT: Twelve minutes. If the screen's empty when we look, we pack.
ROCKY/warm: She's very slow to pack, Jaaake. Don't make her.
> BRANCH A: gone. A tomato timer on his screen: 12:00.
JAKE: If I walk into the Clift and I'm wrong, they move her. If I'm right, they move her.
MANDI: So you don't walk in. You go see the screen. And you find out tonight.
JAKE: Fourteenth and Mission.
// BRANCH B (missed the chime): the existing route.
JAKE: Fourteenth Street. Thirteenth. The Mission. Fourteenth and Mission, under the freeway.
MANDI: That's yours, not his. Drive.
// BOTH BRANCHES.
JAKE: Copy, Doug. Pier Fourteen.
MANDI: You just lied to a cop.
JAKE: First time.
MANDI: Cute.
`);

scene('M09.tomission', { title: "Handwriting", clock: "12:20", light: "overcast", where: "port-gate", kind: "ride" }, `
JAKE: Your friend's client sounds like he narrates nature documentaries.
MANDI/deadpan: He narrates this city. Left at Mission.
JAKE: What's in that van, Jenna? Really.
MANDI/hushed: My grandfather's handwriting. Enough of it to bury a chief.
JAKE: Then we get it back.
MANDI/deadpan: There's that "we" again.
JAKE: A company block. My company's block. Who books rooms in my company's block?
MANDI: Somebody with a company card. Drive.
JAKE: Chat, if you ever see an avocado... run. Just run.
`);

scene('M09.laundromat', { title: "Rule six", clock: "12:40", light: "overcast", where: "valencia_15", kind: "fight" }, `
> Nobody in it. On a folding table, a tablet propped against a jug of detergent, ringing. Dana's photo.
JAKE: Every dryer's on. Who runs every dryer?
MANDI: Somebody who wants it loud.
> He answers. Whiteout on the tablet. (Branch A: this tablet is the promised screen. Dana's tile is there, live, silent, until her one line.)
WHITEOUT: Fourteenth Street. You're so literal, Hotel.
WHITEOUT: Eleven minutes. Good. She's on the screen. Look at her.
WHITEOUT: Rule six. Don't turn around.
> He turns around. Duke fills the back door, mask down over the grin. Kessler at the front. Through the window, the blue Oaktown coupe idles at the kerb, Jay at the wheel, not getting out.
KESSLER: Three. Two.
DUKE: Champ! Laundry day!
MANDI: Hotel. Left one's yours. Lose slowly.
DUKE: You hit like a podcast, champ!
JAKE: My ribs have opinions.
MANDI: Count faster.
> Jake is down. Duke stands over him, grinning, winding up. Then the dryer nearest the door stops. In its round glass, a white mask, looking in. Duke turns, opens his big hands to argue.
DUKE: Hey. Hey, we had this...
> Two moves. The biggest man in the Goon Squad is on the laundromat floor, looking at the ceiling fan.
DUKE: Ohh! She's good!
ROCKY: Say champ again.
DUKE: No, ma'am.
ROCKY: Kesslerrr. Go wait in the car.
> Kessler goes. He doesn't count.
ROCKY/warm: Hi, Jenna. Nice shoes.
MANDI: Roxanne.
ROCKY: Not today. Today I'm working.
> She crouches by Jake and sets an avocado on his chest, gently, like a get-well card.
WHITEOUT: Dana. One.
DANA/angry: Go to bed, Jake. You look terrible.
ROCKY: Bye, Hotel.
> She walks out. Duke limps after her to the blue coupe, keeping his distance. The dryers keep turning.
DOUG: Hotel Guy. Pier Fourteen's clear. Where are you?
JAKE: Laundry.
`);

scene('M10.hoang', { title: "Weather", clock: "16:00", light: "overcast", where: "noodle-counter", kind: "cut", room: "noodle-counter" }, `
> Doug alone at the counter with a bowl he isn't eating. His phone lights: no name.
HOANG: Detective. You look tired.
DOUG: It's Sunday, Mr. Hoang. Everybody looks tired.
THE VOICE: Weather doesn't make the front page, son. You've made the front page.
THE VOICE: An armored truck. A farmers' market. An ATM. Fix your boys, or I'll fix the forecast.
DOUG/hushed: They're off the leash.
THE VOICE: Then find the leash. Breathe out slower than you breathe in.
DOUG: Understood.
HOANG: On the house, Detective.
DOUG: Everything is.
`);

scene('M10.yard', { title: "You don't drive this car", clock: "17:10", light: "fog-evening", where: "goon-yard", kind: "street" }, `
DOUG: An ATM, Jay. Nobody ordered an ATM.
JAY/deadpan: Nobody ordered.
DOUG: Upstairs is reading the paper.
JAY: Then upstairs can drive.
DOUG: Where's the Kastell?
JAY: Hyde Street. In pieces.
DOUG: Whose car is this?
> Jay's eyes go to his own rear-view mirror. The back seat.
JAY: Mine. They ride in it.
DOUG: I put you behind that wheel, Jay.
JAY: You don't drive this car, Doug. Upstairs does.
> The coupe's rear window comes down. Whiteout reads the fence, flat.
WHITEOUT: Welcome to Goonstown.
WHITEOUT: You're parked in a tow-away zone, Detective.
> Doug gets back in his car without a last word. It's the first time in the game he hasn't had one.
> Jay taps his roof twice. He doesn't move. He waits until two taps come back from the back seat. Then he goes.
`);

scene('M10.scheme', { title: "The men behind the badge", clock: "19:00", light: "fog-evening", where: "reyes-market", kind: "cut", room: "flower-shop" }, `
> Buckets, cellophane, a folding table. Park, Jake (his ribs strapped under the tee), and four shop owners who came in through the alley one at a time. A man who sells phone cases. A woman who runs a laundromat. Hoang is not among them.
ROSA: Six hundred a month. Cash, in an envelope. He counts it in front of you, so you can watch him count it.
MANDI: Six hundred. My abuelo paid nine. He was late once. Once.
ROSA/hushed: That was the month they broke his window.
JAKE: Who's he?
ROSA: A nice boy in a polo shirt with a company name on it. Every month a different nice boy.
PARK: Halyard Safety Group. One of Price's companies. Twelve stores on these four blocks, and every one of them pays.
JAKE: So the robberies make people scared. Scared people want the contract. The contract makes Price a man the city listens to.
PARK: Keep going.
JAKE: And whoever stops paying gets a visit. From a man who's always in the neighborhood.
JAKE: The arrangement.
PARK/deadpan: His word. I have shorter ones.
ROSA: And the police?
PARK: Some of them are in this room. One of them is me.
JAKE: How many is "some"?
PARK: Enough to wipe a portal. Not enough to stop me reading the logs of who wiped it.
PARK: And whoever wiped my evidence portal did it with a login from the fifth floor. Upstairs. I can read the log. I can't read the name.
PARK: I called Dana. Twice. Her phone picked up, and nobody spoke.
JAKE: Her sister's has bad reception.
PARK: Okay.
JAKE/hushed: Don't "okay" me.
// Jake has broken rule one by being in this room. He knows it. The next call will know it too.
`);

scene('M10.ruiz', { title: "Sir", clock: "19:40", light: "fog-evening", where: "reyes-market", kind: "street" }, `
RUIZ: Mercer's coming apart. He isn't sleeping. Doug keeps saying it's managed, and every time he manages it, somebody else gets hurt.
JAKE: You knew.
RUIZ: I knew there were envelopes. I didn't know there'd be a shooting.
JAKE: Now you do. So why are you telling me and not a judge?
RUIZ: Doug got me through the academy. He sat with my mother when my father died. You don't understand what I owe him.
JAKE: You have to live with yourself longer than you'll wear that uniform.
RUIZ: Yes, sir.
> Ruiz walks away. The player learns later where he went: to tell Doug that Mercer has been making calls.
`);

scene('M10.mercer', { title: "Come alone", clock: "22:24", light: "night-fog", where: "reyes-market", kind: "call" }, `
MERCER: Is this the hotel guy? Don't say my name. I want out. I have the package from the store, the old man's book.
MERCER: I'll give you the grocer and I'll give you Doug. I'll give you the man Doug calls sir. But I want the lady inspector, and I want it in writing.
MERCER: And your wife. I know where they put her. I didn't sign up for wives, man. I've got kids.
MERCER/scared: The lot under the bridge, south tower. I'm here now. Ten minutes, then I leave. Come alone.
JAKE: Park. It's Mercer. He wants a deal. Under the bridge. Ten minutes, then he's gone.
PARK: I'm forty minutes away. Wait for me. Do not go there without me, Jake.
JAKE: He said alone.
PARK: They always say alone. Wait.
JAKE: He said ten minutes.
PARK: Then he leaves, and I find him tomorrow. Wait for me.
> Jake looks through the door: Jenna on the phone to Lucy, her coat over the crate, the keys in its pocket. He reaches for them.
JAKE/hushed: Okay.
// "Okay" is what Jake says before he disagrees. He doesn't tell Park the part about Dana. Through the door, Jenna is on the phone to Lucy. He takes the keys out of the coat.
`);

scene('M10.navarro', { title: "A quarter", clock: "22:24", light: "night-fog", where: "reyes-market", kind: "call", room: "flower-shop" }, `
MANDI: Two things, Navarro? I've got one. Who is he?
LUCY: The Chief of Police, babe. He's my client's client. I signed a pilot with the Chief of Police.
LUCY: That's not a crime, it's a press release.
MANDI/angry: He's been reading my car.
LUCY: I know, babe. I've seen every one of them.
MANDI: Since when do you know?
LUCY: Since Saturday.
MANDI/angry: It's Sunday.
LUCY: I know what day it is.
MANDI/hushed: You'd sell me for a quarter.
~ 1.2
LUCY/hushed: If you think that, don't call me.
> Jenna hangs up and turns. The crate. The coat. No keys. Down the alley, her tail-lights turning onto Ellis.
MANDI: Hotel. You said okay.
`);

scene('M10.alone', { title: "Save the game", clock: "22:26", light: "night-fog", where: "lucy-sedan", kind: "ride" }, `
JAKE/hushed: Come alone, he says. Under the bridge, he says.
DOUG: Hotel Guy. Check in. Where are you?
> Jake turns the radio face down on the seat. He doesn't turn it off. Not yet.
JAKE/hushed: He knows where she is. He said "put her". Like a thing. Like a coat.
JAKE/hushed: Every game, this is the mission where the guy doesn't come back.
JAKE/hushed: Okay. Save the game, Jake. Save the game.
`);

scene('M10.bridge', { title: "Under the bridge", clock: "22:36", light: "fog-sodium", where: "bridge-lot", kind: "street" }, `
> Jake parks the MEGA 7 at the edge of the lot. As he gets out, it chirps.
SEDAN: Sentry mode on.
> Mercer pacing with a package in brown paper and tape. Unshaven, collar soaked.
MERCER: It was supposed to be a conversation. Scare him, get the book. He grabbed my arm. I have two kids, man.
JAKE: Where's Victor?
MERCER: Cold storage. Price's place on the...
JAKE/urgent: Where's my wife, Ray?
MERCER: Close. She's close, man. They're driving you in circles. She's right next to your...
> Headlights swing across the lot.
MERCER: Get down. Get down!
> Jake drops behind the seawall and starts his phone's recorder. Doug gets out of the car. Ruiz is driving.
DOUG: Ray. Ray. Look at me. Who did you call?
MERCER: Nobody.
DOUG: You called the hotel guy. Mateo tells me you've been making calls, and there's a company car over there with its lights off and its little eyes on. What's in your hand?
MERCER: Insurance.
DOUG: Against me? I've been cleaning up your mess all week.
MERCER: You said nobody gets hurt!
DOUG: And you shot a grocer. So here we are. You want something, Ray. Say it. Make an arrangement with me.
MERCER: I want out. I want...
> The foghorn. Doug fires once under it. Mercer falls.
~ 1.2
> Doug takes the package. He draws a second pistol from Mercer's ankle, presses it into Mercer's hand, and fires it once out to sea.
DOUG: He drew. Mateo. You saw him draw.
> Ruiz cannot speak.
DOUG: Say it back to me.
RUIZ: He drew.
DOUG: Good man. Now go find our friend. He's behind something.
> The flashlight sweeps the seawall. The beam finds Jake's face. They look at each other.
~ 1.2
RUIZ: Nothing here.
> Doug walks to the white MEGA 7. A small red light blinks on its pillar. He leans down to it, nose to the glass.
DOUG: What are you looking at?
> His phone. He straightens before he answers it.
DOUG/hushed: It's done, sir. The package, yes. A company car. Mega Corp. Cameras. Yes, sir. I'll have it brought in.
> Jake can't reach the MEGA 7. Mercer's car sits twenty feet away, door open, keys in. In the back seat, a child's car seat and a small plush dinosaur.
`);

scene('M10.fog', { title: "A dead man's car", clock: "23:05", light: "fog-sodium", where: "bridge-lot", kind: "chase" }, `
JAKE/hushed: Okay. Okay. Chat. I'm in a dead man's car.
JAKE/scared: There's a dinosaur. There's a dinosaur in the back.
KESSLER: Three. Two.
WHITEOUT: Go on one, like a grown-up. We have him.
> The grey van drops back into the fog. The blue coupe does not.
JAKE/scared: Chat. Blue car. Since when is there a blue car?
ROCKY: Hi again, Hotel.
> The Presidio gate. Jay wants to go through. The coupe stops dead on the line anyway.
WHITEOUT: No-entry sign. We'll see him tomorrow.
> Alone in the fog. The radio on the passenger seat comes alive.
DOUG/warm: Hotel Guy. There's been a shooting at the bridge. Are you hurt? Talk to me.
~ 1.2
> Jake stares at the radio. He watched this man do it forty minutes ago.
DOUG: Units have the blue coupe on Doyle Drive, headed for Hunters Point. That's where she is. Go. Now.
JAKE/hushed: No.
DOUG: Hotel Guy.
DOUG: Hotel Guy, where are you going?
JAKE: To bed, Doug.
> He switches the radio off. The first time he has ever hung up on him. He drops it in the footwell and turns east, toward downtown.
`);

scene('N5.ritual', { title: "Night Five", clock: "02:00", light: "2am", where: "night-bus", kind: "ritual" }, `
> He dumped Mercer's car in a parking garage on Van Ness. The night bus: cleaners, line cooks, a woman asleep against the window with her shoes in her lap. On his phone: OFFICER KILLED, PERSON OF INTEREST SOUGHT. The photo is Jake's.
ANCHOR: Police are asking the public's help in locating this man, known online as Hotel Guy, in connection with tonight's shooting of an officer.
> The lobby. Ocampo looks at the television, then at Jake. He doesn't ask how long. He turns the television off.
OCAMPO/hushed: I didn't see you.
> Room 1412. He chains the door. He copies the bridge recording from his phone to the USB drive in the back of the PlayStation.
JAKE: Nobody searches a PlayStation.
> He sits on the floor with his back against the bed, facing the door, holding his ribs. The wall at his left shoulder is the wall to 1413.
`);

scene('N5.mandi', { title: "You took my car", clock: "05:22", light: "dawn", where: "halcyon", kind: "call" }, `
MANDI/angry: You took my car.
JAKE: I took your car.
MANDI: Where's my car?
JAKE: Doug took your car.
MANDI: So you lost my car, to a man who shoots people under bridges, while I was on the phone telling my best friend she'd sell me for a quarter.
JAKE: Yes.
JAKE: Mercer knew where she is. He said she's close. He said "right next to your..." and then the foghorn.
MANDI/hushed: Are you hurt?
JAKE: No.
MANDI/deadpan: Good. Then I get to hurt you. Tomorrow. Sleep.
`);

scene('N5.lucy', { title: "Upstairs", clock: "05:31", light: "dawn", where: "halcyon", kind: "cut", room: "office", note: "the Act II cliffhanger" }, `
> She hasn't slept. Her laptop: SENTRY UPLOAD COMPLETE · FLEET UNIT 7 · IMPOUND LOT. She looks at the first frame and doesn't press play. Her phone lights: CHIEF CHE.
CHE/hushed: Ms. Navarro. I apologise for the hour. Your company car saw something tonight.
LUCY: I'm aware, Chief.
CHE: I'd like it preserved. The original and any copies. Bring it to me yourself. I'd rather it didn't travel.
LUCY/hushed: Of course, Chief. Where?
CHE/hushed: Upstairs. I'll leave the light on.
> She looks at the photo of two girls laughing under the El tracks. She opens a blank document and starts typing. She stands and puts on the jacket.
`);

scene('N5.chime', { title: "Fourteen-thirteen", clock: "05:40", light: "dawn", where: "room-1412", kind: "call" }, `
> The phone: DANA, FaceTime. Whiteout, close to the lens.
WHITEOUT: Rule ten. Tomorrow.
JAKE: What happened to seven, eight and nine?
WHITEOUT: You broke them. Seven was don't meet the inspector. Eight was don't go to the bridge.
WHITEOUT: Nine was always answer the detective.
WHITEOUT: Dana. One.
> Dana in frame: upright, tired, one hand on her stomach. She looks at him for a long time: at the towel round his ribs.
DANA/hushed: Are you hurt?
JAKE: No.
> Under the call, faint: the elevator chime. And then, a breath later, through the wall at his shoulder: the same chime. Three soft notes. The last one a hair flat.
~ 1.2
> Jake turns his head toward the wall. Slowly. The phone in his hand still shows Dana.
WHITEOUT: Get some sleep, Hotel.
> The call ends. The minibar hums. From the other side of the wall, very faint: a cup set down on a saucer.
> He puts his palm flat on the wall.
JAKE/hushed: ...Fourteen-thirteen.
> Black. END OF ACT II.
`);

scene('M06.barks', { title: "Barks", clock: "08:05", light: "morning", where: "halcyon", kind: "chase" }, `
DISPATCH: Four-David, what's your twenty?
DISPATCH: Four-David, you're breaking up. Confirm visual.
DISPATCH: All units, be advised, Hotel Guy is believed to be in a white sedan.
DISPATCH: All units, Hotel Guy sighted. Approach with caution.
DISPATCH: All units, last sighting is stale. Resume patrol.
JAY: That's close, Doug.
JAY: Box me and I park this on your hood.
DOUG: Easy. Easy. Be seen.
DOUG: Four-David. Still on him.
RUIZ: Four-David, I've lost you. Where'd you go?
MANDI: Glass. Not people. Never people.
MANDI: Black car. Ugly driver. Mine.
MANDI: Lights behind us. Don't look at them. Look at the road.
JAKE: I'm not a cop, I'm a witness! I'm a WANTED witness!
JAKE: Okay okay okay okay.
DUKE: That's Goonstown, baby!
DUKE: I felt that one in my seeds!
WHITEOUT: Time. ... Dana's disappointed.
ROCKY/warm: Too slow, Jaaake.
`);
