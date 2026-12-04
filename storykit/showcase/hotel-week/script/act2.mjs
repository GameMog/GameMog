// Hotel Week, ACT II: Days Three to Five (Mission 05 to Mission 10, Nights Three to Five). Notation: dsl.mjs.
// Day Three: institutional marble, then domestic warmth, then the low light of the lobby bar.
// Day Four: glass, luxury and the Bay at dusk, then smeared light and chemical distortion.
// Day Five: an overcast hangover, media glare, then fog and sodium light under the bridge.
import { scene } from './dsl.mjs';

// ═══ DAY THREE · FRIDAY · SOMETHING TO LOSE ═══

scene('M05.wake', { title: 'Rise and shine', clock: '07:50', light: 'fog-morning', where: 'room-1412', kind: 'phone' }, `
> Jake wakes on top of the covers again. Three messages from Dana: a photo of a broccoli floret held up like a trophy; "you didn't answer"; "call me tonight, it's important, not bad important".
> A voicemail. The countdown above it reads 112:10:00.
DOUG*: Rise and shine, Hotel Guy. Big day at City Hall. Wear a jacket.
JAKE/deadpan: I don't own a jacket. I own a hoodie that's been to a board meeting.
`);

// (Goonstown Phase C, the story bible's scene 4, "Fur Coat, June": Mandi's entrance, the Goon Squad at the Clift's kerb,
// the first chase in Lucy's sedan. The robotaxi is ditched for the rest of Act II from here)
scene('M05.lobby', { title: 'Fur Coat, June', clock: '08:00', light: 'morning', where: 'halcyon', kind: 'cut', room: 'hotel-lobby' }, `
> The Clift lobby, morning, the end of the night shift. Ocampo is folding his crossword. At the desk stands a woman in an open white fur coat, sunglasses on, gold at her throat. It's June, and she's indoors.
MANDI/deadpan: Fourteen-twelve.
OCAMPO: I'm afraid I can't give out room numbers, miss.
MANDI: The whole internet knows your room numbers. I'm being polite.
OCAMPO: Then I'll be polite back. No. (beat) Would you like a newspaper while you don't wait?
> The elevator chimes. Jake: hoodie, the room's terrible coffee, hair losing the war.
MANDI: Hotel.
JAKE/hesitant: ...Hi?
MANDI: You're the guy who walked out of Reyes Market with the cameras under his arm.
JAKE/deadpan: That is a very specific way to say good morning.
MANDI: It's the only way I've got. Walk with me.
// She is already walking. He follows, because people do.
`);

scene('M05.curb', { title: 'Three. Two.', clock: '08:04', light: 'fog-morning', where: 'halcyon', kind: 'street' }, `
> Outside, the Geary kerb. Jake's {WAYMO} glides in, dome turning, and a grey panel van slews across its nose. The {WAYMO} stops perfectly.
ROBOTAXI: An obstruction is blocking the vehicle. Please wait inside the hotel.
> Two men get out of the van in black puffers and painted-grin masks: the flat line, and an enormous cartoon grin with drawn-on teeth, cracking seeds.
KESSLER: Phone, Hotel Guy. Three. Two.
MANDI/deadpan: Cute.
> She moves before "one". Fifteen seconds: Mandi against Duke. Duke laughs the whole time, delighted to be hit.
DUKE/shout: CHAMP!
DUKE: Ohh, she's fast!
DUKE: Hah... okay, okay, ow.
DUKE: (staggering, thrilled) Ohhh, I like her! Champ! You got a bodyguard!
JAKE/urgent: She's not my... I met her forty seconds ago!
MANDI: (tossing him keys from the coat pocket without looking) You drive. I don't drive when I'm busy.
> A white car at the kerb: low, sleek, silent, all electric.
JAKE: Whose car is this?
MANDI: My best friend's. Don't scratch it, she'll invoice you.
`);

scene('M05.chase', { title: 'Left', clock: '08:06', light: 'fog-morning', where: 'halcyon', kind: 'chase' }, `
> In the car. Its screen wakes as the doors close: GOOD MORNING, LUCY. The glow on both their faces.
JAKE: It thinks you're Lucy.
MANDI: Everybody wants to be Lucy. Drive.
> In motion. The first chase: the van and the Goon car behind them up Geary. Jake drives; Mandi leans out of the passenger window, coat flaring.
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
> She fires twice at the van's front tyre.
JAKE/shout: You have a gun?
MANDI: I have a permit. From out of state.
JAKE: Is that valid here?
MANDI/deadpan: It's valid on tires.
JAKE: (checking the mirror) Okay. Okay. Where am I taking you?
MANDI: Where were you going?
JAKE: The hospital, Pine and Franklin. To see the man who got shot.
~ 1.0
MANDI: Fourth floor.
// The sunglasses stay on; she holds a beat too long. She knows his floor without asking (Twist 1).
JAKE: How do you know it's the fourth floor?
MANDI: They put the shot people on four. Everybody knows that.
JAKE: Nobody knows that.
MANDI: Drive, Hotel.
`);

scene('M05.victor', { title: 'The avocado man', clock: '08:30', light: 'morning', where: 'hospital', kind: 'cut', room: 'hospital-room' }, `
> He visits Victor in the hospital first. A ward on the fourth floor, six beds, one window with a view of a parking structure. Victor is propped up with his shoulder strapped, a crossword on the blanket he hasn't touched.
VICTOR*: You're the avocado man.
JAKE*: I'm the avocado man.
VICTOR*: You should go and enjoy your vacation.
JAKE*: People keep telling me that. What records, Mr. Reyes?
~ 1.0
// Victor decides whether to trust him. He decides the way he picks fruit: by weight, not by looks.
VICTOR: Every month a man comes. A security company. A "safety subscription". Four hundred. Then six. Then nine.
JAKE: And you paid.
VICTOR: I paid. And I wrote it down. Every payment, every name, every plate. Mine, and eleven other stores.
VICTOR: And a letter, every month, for the man the money went up to.
JAKE: What letter?
~ 1.0
VICTOR/hushed: C.
// The first plant of "upstairs": Victor's book marks a letter, C, for the man the envelopes end up with (Twist 3).
// "I wrote it down" is how Victor fights. Jake will hear it again, from a blanket, in the cold.
JAKE: Where's the book now?
VICTOR: Where it was. Under the counter. With the package they took.
JAKE: They took it.
VICTOR: They took what I let them find.
JAKE*: Do you trust the police?
VICTOR*: Some of them.
JAKE*: The officer who came after. Doug. He seemed...
> Victor turns his face to the window and says nothing more. The parking structure. A gull on its roof. The silence is the answer.
~ 1.2
VICTOR: There's a girl down there in a white coat. In June.
JAKE: She drove me here. I don't actually know who she is.
VICTOR: Tell her to eat something.
JAKE: You know her?
VICTOR/hushed: (closing his eyes) Everybody knows that coat.
// Twist 1's plant: his granddaughter. Jake takes it for the morphine.
`);

scene('M05.corridor', { title: 'Our grocer', clock: '08:52', light: 'morning', where: 'hospital', kind: 'call' }, `
> Jake's phone rings in the corridor, beside a vending machine and a man asleep in a plastic chair.
DOUG*: How's our grocer?
JAKE*: How do you know where I am?
DOUG*: It's my job to know where my witness is. Come to City Hall. I want you to see how the sausage gets its permit.
JAKE: Is that an invitation?
DOUG/warm: It's a jacket occasion, Jake. Did you find a jacket?
`);

scene('M05.car', { title: 'Morphine', clock: '08:56', light: 'morning', where: 'hospital', kind: 'ride' }, `
> Back at the car. Mandi has not moved: sunglasses on, eating nothing.
MANDI: How was he?
JAKE: He said to tell the girl in the white coat to eat something.
MANDI/deadpan: Morphine.
JAKE: That's what I said.
`);


scene('M05.hearing', { title: 'A better San Francisco', clock: '10:00', light: 'marble', where: 'city-hall', kind: 'cut', room: 'rotunda' }, `
> City Hall. The rotunda's grand staircase, the light coming down through the dome in a column you could lean on. A hearing room off the gallery: wood panelling, a curved dais, a crowd of two hundred on folding chairs and more standing at the back.
> A municipal hearing on neighborhood safety, redevelopment and contracts for private security providers. The politics come through competing views, not caricatures.
CHAIR: The committee will hear public comment. Two minutes each, please, and I will hold you to it.
ROSA: I have a flower shop on Ellis, next to Reyes Market. I want my street safe. I also want to stop paying a man every month to tell me it's safe. Both things.
ADVOCATE: If you are buying safety from a private company, you need to know who checks that company. Right now the answer is the company.
CHAIR: Chief Che has asked to address the committee.
> A big man in a dress uniform rises from the front row, unhurried, four invented stars on each shoulder, a challenge coin walking across his knuckles. The room leans toward him before he has said a word.
CHE: Thank you, Madam Chair. People want to walk to their cars without doing arithmetic.
> Laughter. He lets it finish.
CHE: So this morning I've asked Inspector Elena Park to review our task force, top to bottom.
+ Nobody in this city should have to wonder who watches the watchmen. We do. Breathe easy.
CHAIR: Mr. Price. Two minutes. And Supervisor Lam asks me to remind you the number is forty million a year.
PRICE: Nobody here wants to pay for safety twice. I don't either. But the alternative isn't free, it's fear. Fear is the most expensive thing a city can buy.
> A polished speech about restoring confidence. The room is split down the middle and he talks to both halves. Then he turns and opens a hand toward the officers by the wall.
PRICE: And none of this happens without the men and women who do the work. Detective Doug, who coordinates our safety initiatives, and who, this week, was the first man through the door at Reyes Market.
> The room applauds. Doug lifts a hand an inch off his knee, modest, a man who would rather be anywhere else, and is not.
// From the back Jake sees how far Doug's reach goes. Supervisors shake his hand. A union rep slaps his shoulder.
> Among the uniformed officers by the wall stands a man whose face tugs at Jake. A heavy jaw. A scar through the eyebrow, half hidden under the cap. Jake cannot place it. The man looks at four hundred people and, for one second, at him. It is Mercer.
`);

scene('M05.park', { title: 'A fifth line', clock: '11:40', light: 'marble', where: 'city-hall', kind: 'cut', room: 'rotunda' }, `
> On the gallery afterward, in the crush by the staircase, a woman appears at Jake's elbow: forties, a grey raincoat in June, a paper cup of tea she has not drunk.
PARK*: Elena Park. I investigate things the department would rather I didn't. You were at Reyes Market.
JAKE*: I already gave a statement. To Detective Doug.
PARK*: I've read it. It's four lines long. If you remember a fifth, call me directly.
> She gives him a card. Nothing on it but a name, a number and a seal.
JAKE: Your Chief just announced you on television.
PARK: He did. Think about why a man tells the whole room where he's going to look.
JAKE: So everyone knows where not to stand.
PARK/deadpan: (the smallest nod) Call me with the fifth line.
> Across the rotunda, Doug is watching, still smiling at the supervisor he is talking to. Only his eyes change.
`);

// ── Mission 06 ──
scene('M06.ask', { title: 'Come home', clock: '18:20', light: 'golden', where: 'halcyon', kind: 'call' }, `
// (Goonstown Phase C: Mandi drives him home in Lucy's sedan, the robotaxi ditched; the same call, Dana on the phone)
DANA: Come home tonight. We need to talk.
JAKE: Am I in trouble?
DANA/warm: Bring an appetite.
JAKE: That's what people say right before you're in trouble.
DANA: Then bring an appetite and a lawyer.
// He assumes he is in trouble. She lets him. It is easier to be teased than to be told.
DANA: Whose engine is that? That's not a robot.
JAKE: A friend is driving me.
DANA: You don't have friends who drive. You have friends who send links.
MANDI/deadpan: (not taking her eyes off the road) He has one now.
~ 0.8
DANA/warm: Bring her an appetite too.
`);

scene('M06.dinner', { title: 'Thirteen more years', clock: '19:10', light: 'golden', where: 'jake-house', kind: 'cut', room: 'kitchen' }, `
> Home. The kitchen in golden hour, the table laid properly for once, a candle nobody needs yet. Dana has cooked dinner with the vegetables he bought: roasted peppers, broccoli with too much garlic, avocado on everything.
// This is the first time Jake is inside his own house all week. Let the warmth be real. It is the thing Doug will threaten.
DANA: Sit. Eat the broccoli first, I'm watching.
JAKE: You're doing the voice.
DANA: What voice?
JAKE: The voice you do before you tell me something.
DANA*: Explain to me how a man who took a week off to play a video game is spending it in police cars.
JAKE*: Something is wrong with it, Dana. All of it. I can't prove it yet.
DANA*: You can't fix everything you walk past.
JAKE*: I didn't walk past it. I was buying your broccoli.
> She slides an ultrasound photograph across the table, face down, then turns it over with one finger.
JAKE*: What am I looking at?
DANA*: I was going to wait until your week was over. I wanted you to have it. Then you started coming home smelling like a patrol car.
JAKE*: Dana.
DANA*: I'm pregnant.
~ 1.2
> A long silence. The fridge hums. Outside, a neighbor's sprinkler ticks across a lawn.
DANA*: It's a boy.
> Jake cries. For a moment the city, the case and the countdown are gone.
JAKE*: Thirteen years from now he'll be thirteen.
DANA*: That's how it works, yes.
JAKE*: No. He'll be old enough to play the next one with me.
DANA*: That's the first thing you thought?
JAKE*: It was the second. The first one didn't have words.
`);

scene('M06.video', { title: 'Send it to me', clock: '19:50', light: 'dusk', where: 'jake-house', kind: 'cut', room: 'kitchen' }, `
JAKE: I'll cancel the hotel. Tonight. I'll check out, I'll come home, I'll...
DANA: You will not.
JAKE: Dana.
DANA: You waited thirteen years. I'm not going to be the reason you gave it up. Not this, not anything. That's not the deal we made.
DANA/warm: Just remember you've got passengers now.
// She means the baby and herself. He has spent three days as a passenger; she is telling him he is the driver now, and he does not hear it yet.
~ 0.7
> He finally shows her the video. She watches the four seconds with her chin on her fist.
DANA*: Send it to me.
JAKE*: Why?
DANA*: Because you lose things. Send it.
> He sends it. She freezes a frame: the shooter's profile as the mask comes up. Pinches it bigger. The jaw. The scar through the eyebrow.
JAKE/hushed: I've seen him. City Hall. Today. He was standing behind Doug.
// Jake has seen that jaw at City Hall, on the officer standing behind Doug. The man in the mask was a police officer.
DANA*: You call the inspector. Not him. Her.
> Jake uploads the clip to Park through her evidence channel: a plain grey upload page, a progress bar, "Received 19:58". His phone lights up: DOUG. For the first time he lets it ring.
~ 1.2
> Fade on the ultrasound photograph, on the table between the plates. This is the emotional midpoint of Hotel Week.
`);

scene('M06.door', { title: 'A getaway driver', clock: '20:05', light: 'dusk', where: 'jake-house', kind: 'street' }, `
> The doorstep after dinner. The white sedan at the kerb, its window down, the coat a pale shape in it.
DANA: Who's in the coat?
JAKE: My driver.
DANA/deadpan: You have a driver.
MANDI: (from the car) He has a getaway driver, ma'am.
DANA/hushed: (to Jake, quietly) I like her. I don't like that you need her.
// The game's most dangerous alliance, planted: the one who reads filings and the one who shoots tyres.
`);

scene('M06.tail', { title: 'Engine on', clock: '20:12', light: 'dusk', where: 'jake-house', kind: 'ride' }, `
> At the end of the block a dark Goon car sits with its engine running and its lights off. It pulls away as the white car's lights come on.
MANDI: That car's been at the end of your block since we got here. Engine on. Nobody's looked at a phone.
JAKE: That's what Dana says about people who are watching you.
MANDI: Your wife's smart. Follow it.
JAKE: I'm following it. I'm following it at a respectful distance.
MANDI/deadpan: Respect him less.
`);

scene('M06.yard', { title: 'Welcome to Goonstown', clock: '20:20', light: 'dusk', where: 'goon-yard', kind: 'street' }, `
> The tow yard under the freeway: chain-link, stacked wrecks, sodium light. A hand-painted sign on the fence, edited with spray paint to read WELCOME TO GOONSTOWN. Duke steps out of the shed cracking sunflower seeds, his mask rolled up like a beanie, then pulled down over the grin.
DUKE/shout: Ohh, it's the fur coat! Round one, let's go!
> The fight. Mandi is faster than a man that size has any right to expect. On the last exchange she rips the mask off his head. Duke is delighted, not hurt.
DUKE/shout: Hah! She took my mask! Somebody get my mask!
> He sees Jake for the first time. His whole face lights up.
DUKE/warm: Champ! Nice driving Thursday! You took that ramp like a pro!
JAKE/hesitant: (very slowly) Thursday.
MANDI: What happened Thursday?
JAKE: I chased him. For Doug. In Doug's car. He was in the van.
DUKE/warm: Best day of my month, champ.
> Sirens somewhere under the freeway, coming closer. Duke picks his seeds up off the ground, one by one, and walks into the dark between the wrecks.
// T5 lands: the van Jake chased on Day Two for Doug was Doug's own crew. The recovery was staged, and Jake drove the getaway's escort.
`);

scene('N3.ritual', { title: 'Night Three', clock: '23:00', light: 'lobby-bar', where: 'halcyon', kind: 'ritual' }, `
> Jake walks into the lobby holding the ultrasound. The lobby bar is low amber light and one pianist playing to nobody. Doug is on a stool with a drink in front of him, as if he has been there for hours.
OCAMPO: (quietly, as Jake passes the desk) Your friend's been here since nine.
DOUG*: You didn't pick up.
JAKE*: I was having dinner with my wife.
DOUG*: Good. A man should. Sit.
> He sees the photograph before Jake can pocket it.
DOUG*: Is that what I think it is? Look at that. Congratulations, Dad.
// The first "Dad". It is warm and it is a threat, and it should be impossible to tell which.
JAKE*: Thank you.
DOUG*: Boy or girl?
JAKE*: We're keeping that to ourselves.
DOUG*: Sure. Family is private. (He turns his phone around: a photo of Jake carrying the security recorder out of Reyes Market.)
+ This isn't, though. Somebody posted it. You, walking out of a crime scene with the cameras under your arm.
JAKE*: You asked me to carry that.
DOUG*: I know I did. I'm not threatening you, Jake. I'm explaining how this looks.
+ Stay close to me and it looks like nothing. Tomorrow night some people want to meet you.
~ 0.8
DOUG/warm: Get some sleep. (He finishes the drink and stands.) It's a boy, by the way. I can always tell.
> Doug leaves forty percent on the bar. At the far end of it, sunglasses on at eleven at night, Mandi has been there the whole time.
MANDI/deadpan: He tipped forty percent. Nobody tips forty percent unless they own the bartender.
JAKE: He guessed the boy.
MANDI: He didn't guess, Hotel. Somebody told him.
JAKE: Nobody knows. Dana and me. That's it.
MANDI: And the clinic. And the clinic's computer. And whoever the clinic's computer talks to. Somebody always knows.
// Jake told him nothing. Doug guessed, or he didn't. It is a joke, and it is a test, and Jake cannot tell which, and neither can the player.
> Upstairs, the ritual breaks: Jake checks the hallway in both directions before he closes the door. The countdown: 97:00:00.
`);

// ═══ DAY FOUR · SATURDAY · NOTHING IS WHAT IT SEEMS ═══

scene('M07.bakery', { title: 'A good identification', clock: '10:00', light: 'morning', where: 'bakery-embarcadero', kind: 'cut', room: 'bakery' }, `
> A crowded Saturday bakery near the Embarcadero, a queue out of the door, the Ferry Building clock through the glass. Park has a corner table and a manila folder. She lays out photographs of the task force like a hand of cards.
> He puts his finger on Ray Mercer.
PARK*: That's a good identification. It isn't a case.
JAKE*: I watched him shoot a man.
PARK*: And his lawyer will say you watched for four seconds, over a produce bin. I need it to stand next to something that can't be cross-examined.
// Park never promises what she cannot deliver. That is the whole of her charm, and Jake has never met anyone like it.
PARK: Three things, and none of them is a case. Money moving between Price's companies, city contracts and four men on Doug's task force.
PARK: Complaints from shop owners that vanished, or came back as "neighbor disputes". And a grocer with a book that could tie it all together.
JAKE*: Does Doug know you're looking?
PARK*: He knows someone's asking questions. Last night he showed you a photograph. That's a man checking whether you'll fold. Don't get in his car again.
JAKE*: What if he doesn't ask?
PARK*: He always asks. That's how he keeps his hands clean.
JAKE: You want a pastry? You've been looking at that croissant like it owes you money.
PARK/deadpan: I don't eat on duty.
JAKE: Are you on duty?
PARK: Not officially. That's why I'm so careful.
`);

scene('M07.curb', { title: 'One last ride', clock: '17:00', light: 'golden', where: 'halcyon', kind: 'street' }, `
> At five p.m. Doug is outside the hotel, leaning on his car with two iced coffees. The same lean. The same coffees. The light is long and orange now and it makes him look like a postcard of himself.
DOUG*: One last ride.
JAKE*: I'm done riding, Doug.
DOUG*: Mercer's in trouble. The young guy you saw at City Hall. He's about to do something stupid, and you have the wrong idea about him, about Reyes, about all of it.
+ One night and I clear it up. (A beat.) I had a unit drive past your house, by the way. Twice. Dana's car was in the driveway. You're welcome.
// "You're welcome" is the threat. Doug says it like a neighbor who watered the plants.
> Jake gets in. Doug hands him a coffee.
DOUG*: I stood in line twenty minutes for that.
`);

// (C3.3, the owner's dead air: the drive back to the hotel, Mandi riding with him)
scene('M07.back', { title: 'A rumor', clock: '16:50', light: 'golden', where: 'lucy-sedan', kind: 'ride' }, `
> Jake drives Lucy's car back up from the water. Mandi watches him, not the road.
MANDI/deadpan: You signal for every lane change.
JAKE: It's the law.
MANDI/deadpan: It's a rumor.
~ 3
JAKE: You said you don't drive.
MANDI: I don't drive when I'm busy. Watching you drive is work.
`);

scene('M07.mask', { title: 'Who decides', clock: '17:20', light: 'golden', where: 'doug-car', kind: 'ride' }, `
> Tonight every drink that reaches Jake through Doug is dosed. The canon holds whatever the player chooses. Jake never knows he has taken anything until it is too late.
> On the ride the mentor's mask slips for the first time. Doug drives slower than usual, the windows up, the radio off.
DOUG*: Twenty-two years. You know what I learned? The rules are written by people who never had to hold a neighborhood together with their hands.
JAKE*: Who decides when holding it together becomes a crime?
DOUG*: Usually someone who wasn't there.
JAKE*: I was there. In the produce aisle.
DOUG*: (looking at him for a long moment) Drink your coffee.
~ 1.2
> They drive west, toward the water, the sun in their eyes.
`);

// ── Mission 08 ──
scene('M08.reception', { title: 'The glass house', clock: '20:00', light: 'dusk-bay', where: 'glass-house', kind: 'cut', room: 'glass-house' }, `
> A private reception in a glass house above the Bay: three floors of glass on a hillside, the Golden Gate a red line across the window wall, the sky turning the color of a peach. Donors, contractors, officials and off-duty police. A string trio. Waiters with trays of champagne.
DOUG: Everyone, this is Jake. Technology entrepreneur. He wants to understand public safety.
JAKE: I really just want to understand the canapes.
> Laughter. Jake's reputation is Doug's cover, and it works. Price works the room, a hand on every elbow.
PRICE: Jake. You came. Doug said you might be... reluctant.
JAKE: Doug says a lot of things.
PRICE/warm: He does. And most of them come true. (He touches Jake's elbow and is gone.)
> A waiter offers champagne. Doug takes two glasses and hands one to Jake without looking at him.
// The dose arrives. Build the impairment as gameplay, not a cutscene: the countdown digits drift, faces smear, the floor tilts toward the windows, subtitles lag and show the wrong word, choices rearrange themselves under the player's thumb.
@ 20:30 The light in the room slides a few degrees, then a few more.
JAKE: Is it hot in here? It's hot in here. Is the floor... is the floor supposed to do that?
`);

scene('M08.terrace', { title: 'Three voices', clock: '20:50', light: 'dusk-bay', where: 'glass-house', kind: 'cut', room: 'glass-house' }, `
> Through a half-open terrace door Jake hears three voices. He stands in the curtain's fold with a hand on the glass.
MERCER*: He looked right at me, Doug. The hotel guy. At City Hall he looked right at me.
DOUG*: He looked at four hundred people. It's being managed.
MERCER*: I shot a grocer!
PRICE*: Keep your voice down. I paid for a conversation with that old man. A conversation.
+ I got a shooting on the evening news the same week as my contract.
DOUG*: And I got there in ninety seconds, and I've had the only witness in my passenger seat for four days. Nolan. Ray. It's being managed.
PRICE~: Then manage it before the signing. After that I don't know either of...
= was: Then manage it before the signing. After that I don't know either of you.
= why: the story bible (T3): the voice on the speakerphone cuts him off before the last word
> A phone lies face up on the table between the glasses, on speaker. Everybody stops.
THE VOICE/hushed: (from the phone: soft, slow, a bass you lean toward) Nolan. Breathe out slower than you breathe in.
+ Detective. The witness is behind the curtain on your left. He has been for a minute and a half. The house cameras are very good.
> Doug turns his head, without hurry.
JAKE/hushed: (to himself, swaying, the shoe-recording still running) Two Dougs. There's... there's two Dougs.
// Jake finally understands. The robbery was a recovery job. Doug arrived to control the scene. The ride-alongs were never about identifying a suspect; they were about finding out what Jake knew.
> He fumbles for his phone to record and gets forty seconds of his own shoe.
`);

scene('M08.door', { title: 'There\'s two of you', clock: '20:58', light: 'dusk-bay', where: 'glass-house', kind: 'cut', room: 'glass-house' }, `
> He tries to leave. Mercer catches him at the door.
MERCER*: You're him. Why are you looking at me like that?
JAKE*: I'm not. There's two of you.
MERCER*: What did you hear?
// The fight is clumsy and frightening. Jake's inputs lag and his punches miss, and a falling tray of glasses is what saves him.
MERCER/urgent: It wasn't supposed to... you don't know what he's like. Just tell me what you heard. Just tell me!
`);

scene('M08.escape', { title: 'Stopping for a red light', clock: '21:08', light: 'blue-hour', where: 'robotaxi', kind: 'taxi' }, `
> He staggers down the drive and into a robotaxi he somehow managed to call. The door locks with its soft chime.
// The robotaxi that will not break the law, about forty-five seconds of it: Mercer behind, every red light obeyed. It ends in the ditch.
ROBOTAXI*: Please fasten your seat belt.
JAKE*: Go. Go! He has a gun!
ROBOTAXI*: Stopping for a red light.
JAKE: It's red for everybody! It's red for HIM!
ROBOTAXI: For your safety, please remain seated.
> Headlights fill the rear window. Mercer's car noses into the box behind them, close enough to touch.
ROBOTAXI: A vehicle is following closely. Driving cautiously.
JAKE: Don't drive cautiously! Drive... incautiously! Chat! Chat, tell it to drive incautiously!
`);

// (C3.4, the dead air: Mercer's struggle at the door talked through, each line at its second (gen.mjs barks))
scene('M08.fight', { title: 'The door', clock: '20:58', light: 'dusk-bay', where: 'glass-house', kind: 'fight' }, `
JAKE/urgent: I didn't hear anything! I was looking at the water!
JAKE/urgent: Okay, I heard a little!
JAKE/shout: Chat! If I die, it was the guy in the nice shoes!
`);

scene('M08.ditch', { title: 'The ditch', clock: '21:12', light: 'blue-hour', where: 'ditch', kind: 'street', note: 'the Act II bonus set piece: the robotaxi stopped at the red, Mercer on foot, Mandi\'s white car through his' }, `
> The red light at Van Ness and Broadway. Mercer is out of his car with the gun low, walking up through his own headlights.
MERCER/urgent: Just talk to me! Hotel Guy! I only want to talk!
> From the cross street, a white car with no lights at full boost T-bones Mercer's empty car and spins it into the crosswalk. Mercer dives. Glass rains on the robotaxi's hood.
ROBOTAXI: An incident has occurred nearby. Please remain calm.
MANDI: (window down, sunglasses, at night) Hotel. Get in the car.
JAKE: I'm in a car.
MANDI/deadpan: Get in a car that commits crimes.
JAKE/urgent: App. App, pull over. Pull over!
ROBOTAXI: Pulling over. Please wait for traffic to pass.
MANDI: I am traffic.
> Jake falls out of one car and into the other.
ROBOTAXI: (to the empty back seat) Your trip has ended. Thank you for riding. Remember your belongings.
`);

scene('M08.getaway', { title: 'A car that commits crimes', clock: '21:14', light: 'blue-hour', where: 'halcyon', kind: 'ride' }, `
> In motion. Mandi drives; Jake is slumped in the passenger seat. Mercer's car is back in the mirror, one headlight out.
JAKE/hushed: I left my belongings. I think I left my legs.
MANDI: Talk to me. What did you hear?
JAKE: Price. And Mercer. And Doug. And another Doug.
MANDI: There's one Doug.
JAKE: There was a Doug in a phone. A softer Doug. He told Price to breathe. He knew where I was standing.
MANDI: Did you get it?
JAKE: I got forty seconds of my shoe. It's a good shoe. It's a really good shoe, Mandi.
MANDI: (boosting through a gap between two buses) Where do you want to go?
JAKE: Home. No. Not home, they know home. The hotel. Fourteen-twelve. Nobody gets past Ocampo.
MANDI: That's the first place they'll look.
JAKE: Okay.
MANDI/deadpan: Don't "okay" me, Hotel. I've known you two days and I already know what that word means.
`);

scene('M08.curb', { title: 'A lot of coat for June', clock: '21:30', light: 'blue-hour', where: 'halcyon', kind: 'street' }, `
> The Clift curb. Doug's cruiser is already there. Doug leans on it as if he has been there an hour.
DOUG/warm: There he is. Thank you, miss. I'll take it from here. Police.
MANDI: He's with me.
DOUG: He's with the department, ma'am. Everybody is, eventually. (He looks at the coat.) That's a lot of coat for June.
MANDI/deadpan: That's a lot of badge for a Saturday.
DOUG/warm: (unbothered, almost fond) You've got a man's car on your bumper. Want me to take a look at it, or do you want to drive away while I don't?
JAKE/hushed: (barely) Go. Mandi. Go.
> She goes. At the corner she says his plate out loud, once, to memorise it.
`);

scene('N4.ritual', { title: 'Night Four', clock: '01:00', light: 'late-night-smear', where: 'halcyon', kind: 'ritual' }, `
@ 01:00 He has lost three hours. The phone says 01:00. The last time he looked it said 21:44.
> Jake crosses the lobby with one hand on the wall. The marble breathes. Ocampo stands up behind the desk.
OCAMPO: Mr. Fourteen-twelve? How long...
> Jake can't read his own phone. The digits slide off the glass. He doesn't answer.
> He rides the elevator with his forehead on the mirror, and gets down the fourteenth-floor hallway. Doug is sitting on the carpet outside Room 1412 with his back against the door.
DOUG*: There he is. Easy. Easy, Hotel Guy. I got you.
JAKE*: You... the coffee...
DOUG*: You had a big night. Let's get you horizontal.
> Black. Then fragments: Doug holding Jake's phone up to Jake's face to unlock it. Doug's thumb moving on the screen. A glass of water set down on the nightstand. The door closing softly.
DOUG/hushed: (low, his thumb on Jake's phone) Sorry, Hotel Guy. Sir wants it clean.
// The ritual does not happen at all tonight. The escape was real and it did not matter: Jake ran to the one place Doug knew he would go.
`);

// ═══ DAY FIVE · SUNDAY · THE PRICE OF KNOWING ═══

scene('M09.note', { title: 'Hydrate', clock: '09:00', light: 'overcast', where: 'room-1412', kind: 'explore' }, `
> Jake wakes in his clothes at 9 a.m. Grey light, the window white with high overcast. On the nightstand: the glass of water and a note on hotel stationery.
JAKE/hushed: "Hydrate. D."
> Forty-one missed calls. The robbery video is gone from his phone, gone from his cloud account. The recently-deleted folder is empty too.
JAKE: Okay. Okay. Where's... where is it. Where is it.
`);

scene('M09.news', { title: 'A wanted man', clock: '09:08', light: 'overcast-glare', where: 'room-1412', kind: 'cut', room: 'hotel-room' }, `
> The news has the story: the viral Hotel Guy is linked to a string of robberies. The footage is every favor, in order, pulled from the campaign's favor log.
ANCHOR: The man the internet calls Hotel Guy is now at the center of an investigation into a string of Tenderloin robberies.
ANCHOR: Here he is leaving Reyes Market, minutes after the shooting, with the store's security recorder under his arm.
ANCHOR: Here, on Hyde Street, holding what appears to be an envelope of cash. Here, at a waterfront warehouse, signaling with a car horn.
ANCHOR: And here, at the wheel of a police vehicle during a high-speed chase in SoMa.
ANCHOR: And last night, at a private reception, swinging at an off-duty officer before falling into a car. Sources say he was intoxicated.
> Under Jake's famous post the comments have turned. Yesterday he was a legend. Today he is a punchline and a suspect.
`);

scene('M09.doug', { title: 'How\'s the head', clock: '09:20', light: 'overcast', where: 'room-1412', kind: 'call' }, `
> Doug calls.
DOUG*: How's the head?
JAKE*: You drugged me.
DOUG*: You had a coffee and three champagnes at a party where sixty people watched you fall into a caterer. I told you how it would look. Now it looks.
// "Now it looks." The phrase has turned all the way round. It is no longer an explanation; it is a verdict.
JAKE*: Are you threatening me?
DOUG*: I'm the only one in this city who isn't. You're famous, Jake. That's why you're still breathing.
+ It's also why nobody will believe a word you say. Stay close to me and I walk you through it.
`);

scene('M09.park', { title: 'With a time on it', clock: '09:24', light: 'overcast', where: 'room-1412', kind: 'call' }, `
> Park calls next.
PARK*: Don't take anything, not even an aspirin. There's a clinic on Post Street and I've called ahead. I want your blood drawn and logged within the hour, with a time on it.
JAKE*: It'll show I was high.
PARK*: It'll show what he gave you and roughly when. A hotel camera has you sober at five o'clock and in his car at five-oh-two. Let the numbers talk.
+ And the clip you uploaded is gone from the evidence portal. Someone with a login pulled it.
JAKE*: He wiped my phone too.
PARK*: Then we have my notes and your memory. Don't run, don't delete anything, and don't talk to his people.
`);

scene('M09.post', { title: 'Where the exits are', clock: '09:40', light: 'overcast', where: 'post-clinic', kind: 'ride' }, `
> Mandi drives him to the clinic in Lucy's sedan.
MANDI: Post Street. Two minutes. I'll wait in the car.
JAKE: You always wait in the car.
MANDI/deadpan: The car's where the exits are.
`);

scene('M09.clinic', { title: 'Post Street', clock: '09:48', light: 'overcast', where: 'post-clinic', kind: 'street' }, `
> A clinic on Post Street, the waiting room full of Sunday: a kid with a sprained wrist, a man with a cough. Everyone has seen the news. A nurse looks at Jake, then at the television, then back. She draws his blood anyway and writes the time on the label in big careful numbers: 09:51.
`);

scene('M09.dana', { title: 'With timestamps', clock: '10:15', light: 'overcast', where: 'post-street', kind: 'call' }, `
> Dana has seen the news, and she is not fooled.
DANA*: That is the man who stood in front of our house and called you a hero.
JAKE*: The video's gone, Dana. He wiped my phone. He wiped the police copy.
DANA*: He didn't wipe mine.
~ 1.0
JAKE*: I love you.
DANA*: I know. I have it in writing, with timestamps. Every text since the market. I'm keeping all of it.
DANA: Is that the driver?
MANDI: Hi.
DANA: Keep him alive.
MANDI/deadpan: Keep him off camera.
DANA/tease: You're going to be bad at that.
`);

scene('M09.market', { title: 'Family emergency', clock: '11:30', light: 'overcast', where: 'reyes-market', kind: 'street' }, `
> Reyes Market, overcast glare. The grille is down. A hand-written sign, CLOSED · FAMILY EMERGENCY, is already curling. Next door, Rosa is wiring buckets of carnations to the front of her shop.
JAKE: He never came home from the hospital. Rosa says two men in a gray van took him, and he walked to it on his own feet.
> Mandi crouches, takes a key ring out of the coat, and opens the padlock.
JAKE/hesitant: Why do you have a key?
MANDI: (rolling the grille up hard, a metal scream) Because I'm the family emergency.
ROSA/warm: (from the flower shop, a bucket in her arms) Mandita? Oh, Mandita. You came.
MANDI: Hi, Rosa.
ROSA/tease: You look like your mother. You dress like your grandfather's bad side.
JAKE: Your grandfather.
MANDI: (the sunglasses off for the first time) Victor Reyes. He taught me to pick an avocado by the weight and a man by his hands.
+ Yours were shaking in that photo, Hotel. Carrying his cameras out to a cop car.
JAKE: You thought I was one of them.
MANDI/deadpan: I thought you were dirty or stupid. Three days in a car with you, I've narrowed it down.
JAKE: And?
MANDI: You're still alive. Dirty people get looked after.
JAKE: Why didn't you just tell me?
MANDI/deadpan: Because the last man I told everything to bet my rent on a duck.
ROSA/urgent: (sharp, pointing) That one. That's the van. The blue sticker.
> A gray van idles at the corner of Ellis. On its windshield, a blue port permit. Two taps on its roof. It pulls away, slow, daring them.
MANDI: Keys, Hotel.
JAKE: You drive.
MANDI: (racking the slide) I'm busy.
// The T1 reveal lands as a joke and a confession at once: the sunglasses come off, and she says the true thing in the plainest words she has.
`);

scene('M09.jump', { title: 'The Hyde Street Jump', clock: '11:40', light: 'overcast', where: 'hyde-filbert', kind: 'ride', note: 'the Act II set piece: Jake drives Lucy\'s car, Mandi works the window; the van leads, two Goon cars behind' }, `
> In motion. The gray van, the Goon car and Jay's push-bar car. Jake drives the white car; Mandi works the window.
JAKE/urgent: They're splitting! The van's going up the hill, the car's coming round behind us!
MANDI: The van has the book. The van knows where my grandfather is. Stay on the van.
DUKE/shout: (leaning out of the Goon car, his mask rolled up like a beanie, ecstatic) Champ! Twice in one week! Nice driving Thursday!
JAKE: How does he know I was driving on Thursday?
MANDI/deadpan: Ask him after. Left.
JAKE/scared: That's Hyde Street. Hyde Street is basically a wall.
MANDI: Then climb it.
JAKE/scared: There's a cable car!
MANDI: Then go over it.
JAKE/shout: Nobody goes over a cable car!
MANDI: Hotel. Thirteen years. Show me.
> Boost up the hill. The crest at Filbert. Air. Slow motion: the cable car's bell clangs underneath, Mandi's coat flares out of the window, and she puts two rounds into the Goon car's front tyre in the air. It lands nose-first and cartwheels; Boyd's car ploughs into it. Fire.
JAKE/shout: (landing, screaming, then laughing, then screaming) Clip that! Somebody clip that!
MANDI/deadpan: Your chat isn't here, Hotel.
JAKE: My chat is always here.
> Down Hyde to the water, the van weaving the Wharf's traffic. A port gate rolls open for the blue permit at Pier 45 and closes on the white car's bumper. Behind the fence: sheds with no windows, forklifts, gulls.
MANDI: (watching the van vanish into the pier) Piers. A hundred buildings with no windows.
JAKE: We'll find him.
MANDI/hushed: Don't say "we" like a man who's going home tonight.
// (C3.4, the dead air: after the call to Navarro, the last of the drive down to the gate talked through)
~ 3
JAKE: Your friend's client sounds like he narrates nature documentaries.
MANDI/deadpan: He narrates this city. Slow down. Gate's coming up.
~ 4
JAKE: What's in that van, Mandi? Really.
MANDI/hushed: My grandfather's handwriting. Enough of it to bury a chief.
~ 4
JAKE: Then we get it back.
MANDI/deadpan: There's that "we" again.
> The car's screen flickers. A banner they have never seen slides up: PARTNER ACCESS · OFFICE OF THE CHIEF · LIVE.
`);

// (C3.4, the dead air: the ride back to Reyes Market, Mandi at the wheel)
scene('M09.tomarket', { title: 'Closest', clock: '11:20', light: 'overcast', where: 'lucy-sedan', kind: 'ride' }, `
> Mandi drives Lucy's car back to the Tenderloin, one hand on the wheel, Jake holding the door handle.
JAKE: You drive like you're angry at the road.
MANDI/deadpan: I'm angry at everything. The road's just closest.
~ 4
JAKE: Where are we going?
MANDI: My grandfather's store. Somebody there still owes me a hug.
`);

scene('M09.navarro', { title: 'Navarro', clock: '11:52', light: 'overcast', where: 'port-gate', kind: 'call' }, `
> Mandi, very quiet, dials. On speaker: Lucy, low, somewhere with an echo, marble, a big room.
MANDI/hushed: Navarro.
LUCY/hushed: Babe. I can't talk.
MANDI: Your car has a friend. Every time I park, men in masks show up like it's brunch. Three days.
LUCY: Two things. One: get out of the car. Two: don't touch the module.
THE VOICE/hushed: (off, behind her, soft, unhurried) Ms. Navarro. Take your call. We'll wait.
> Jake goes very still. He knows that voice from somewhere, and he can't place it.
LUCY/warm: I'll call you back. Trust me.
MANDI/deadpan: That's what people say right before you're in trouble.
// Lucy's split loyalty in four lines: she warns her friend off the car in the same breath as she protects the module, and she answers to the man behind her. The setup for her twist: "Trust me" is true.
`);

scene('M09.fuse', { title: 'The fuse', clock: '11:54', light: 'overcast', where: 'port-gate', kind: 'street' }, `
> She hangs up, reaches under the dash and rips out the fleet fuse. The screen dies.
JAKE: Who was that? In the room with her.
MANDI: Her client.
JAKE: (frowning, half to himself) He sounded like a weighted blanket.
`);

// ── Mission 10 ──
scene('M10.scheme', { title: 'The men behind the badge', clock: '19:00', light: 'fog-evening', where: 'reyes-market', kind: 'cut', room: 'flower-shop' }, `
> The back room of Rosa's flower shop: buckets, cellophane, a folding table. Park, Jake and four shop owners who came in through the alley one at a time. A man who sells phone cases. A woman who runs a laundromat. Hoang is not among them.
ROSA: Six hundred a month. Cash, in an envelope. He counts it in front of you, so you can watch him count it.
MANDI: (from the doorway) Six hundred. My abuelo paid nine. He was late once. Once.
ROSA/hushed: That was the month they broke his window.
JAKE: Who's he?
ROSA: A nice boy in a polo shirt with a company name on it. Every month a different nice boy.
PARK: Halyard Safety Group. One of Price's companies. Twelve stores on these four blocks, and every one of them pays.
JAKE: So the robberies make people scared. Scared people want the contract. The contract makes Price a man the city listens to.
PARK: Keep going.
JAKE: And whoever stops paying gets a visit. From a man who's always in the neighborhood.
~ 0.8
JAKE: The arrangement.
PARK/deadpan: His word. I have shorter ones.
ROSA: And the police?
PARK: Some of them are in this room. One of them is me.
JAKE: How many is "some"?
PARK: Enough to wipe a portal. Not enough to stop me reading the logs of who wiped it.
PARK: And whoever wiped my evidence portal did it with a login from the fifth floor. Upstairs. I can read the log. I can't read the name.
// Jake builds the scheme himself, out loud, from what he has seen. Park only checks his arithmetic. A few people inside real institutions: she is the proof that they are not all of them.
`);

scene('M10.navarro', { title: 'A quarter', clock: '22:04', light: 'night-fog', where: 'reyes-market', kind: 'call', room: 'flower-shop' }, `
> In the alley behind Rosa's, the back door propped on a bucket. Mandi's half of a fight, and Lucy's, on speaker, coming through the door.
MANDI: Two things, Navarro? I've got one. Who is he?
LUCY: The Chief of Police, babe. He's my client's client. I signed a pilot with the Chief of Police.
+ That's not a crime, it's a press release.
MANDI/angry: He's been reading my car.
LUCY: I know, babe. I've seen every one of them.
MANDI: Since when do you know?
LUCY: Since Saturday.
MANDI/angry: It's Sunday.
LUCY: I know what day it is.
MANDI/hushed: You'd sell me for a quarter.
~ 1.2
LUCY/hushed: If you think that, don't call me.
> Mandi hangs up and turns round. The crate. The coat. No keys. Down the alley, her tail-lights are turning onto Ellis.
MANDI/hushed: (soft, almost impressed) Hotel. You said okay.
// Lucy doesn't defend herself. She can't, yet: the friend she is protecting has to believe it, because the man reading the car is watching Mandi's face.
`);

scene('M10.ruiz', { title: 'Sir', clock: '19:40', light: 'fog-evening', where: 'reyes-market', kind: 'street' }, `
> Ruiz finds Jake outside the market, out of uniform and scared: twenty-six, a windbreaker over a gym shirt, hands in his pockets so they don't shake.
RUIZ*: Mercer's coming apart. He isn't sleeping. Doug keeps saying it's managed, and every time he manages it, somebody else gets hurt.
JAKE*: You knew.
RUIZ*: I knew there were envelopes. I didn't know there'd be a shooting.
JAKE*: Now you do. So why are you telling me and not a judge?
RUIZ*: Doug got me through the academy. He sat with my mother when my father died. You don't understand what I owe him.
JAKE*: You have to live with yourself longer than you'll wear that uniform.
~ 0.8
RUIZ: Yes, sir.
> Ruiz walks away. The player learns later where he went: to tell Doug that Mercer has been making calls.
`);

scene('M10.dana', { title: 'A bag in the car', clock: '20:30', light: 'fog-evening', where: 'jake-house', kind: 'call' }, `
> That evening Dana sees unfamiliar men outside the house, a dark car with its engine running at the end of the block for an hour. She does not wait to be told. She calls Park, puts a bag in the car and leaves for a place Park arranges.
DANA: There's a car outside the house. Two men. They've been there an hour and they haven't once looked at their phones.
JAKE: Dana, get out of...
DANA: I'm in the car. I'm already on the freeway. Park's sending me somewhere with bad coffee and a lock. I'm not telling you where.
JAKE: Why not?
DANA/tease: Because you'd come. Eat something.
`);

scene('M10.mercer', { title: 'Come alone', clock: '22:00', light: 'night-fog', where: 'reyes-market', kind: 'call' }, `
> At 10 p.m., in the alley behind Rosa's, an unknown number calls. Mandi's coat is over a crate inside the back door, the white car's keys in the pocket.
MERCER*: Is this the hotel guy? Don't say my name. I want out. I have the package from the store, the old man's book.
MERCER~: I'll give you the grocer and I'll give you Doug. I'll give you the man Doug calls sir. But I want the lady inspector, and I want it in writing.
= was: I'll give you the grocer and I'll give you Doug. But I want the lady inspector, and I want it in writing.
= why: the story bible (T3): the man upstairs, named by the one who is about to die for it
+ The lot under the bridge, south tower. One hour. Come alone.
JAKE: Park. It's Mercer. He wants a deal. Under the bridge, one hour.
PARK: I'm forty minutes away. Wait for me. Do not go there without me, Jake.
JAKE: He said alone.
PARK: They always say alone. Wait.
JAKE: Okay.
// "Okay" is what Jake says before he disagrees.
> He does not wait. Through the door, Mandi is on the phone to Lucy. He takes the keys out of the coat.
`);

// (C3.3, the owner's dead air: the drive to the lot under the bridge, alone, talked to himself)
scene('M10.alone', { title: 'Save the game', clock: '22:35', light: 'night-fog', where: 'lucy-sedan', kind: 'ride' }, `
> Jake drives Lucy's car out along the water toward the bridge, alone. The fog takes the city a block at a time.
JAKE/hushed: Come alone, he says. Under the bridge, he says.
~ 3
JAKE/hushed: Every game, this is the mission where the guy doesn't come back.
~ 3.5
JAKE/hushed: Okay. Save the game, Jake. Save the game.
`);

scene('M10.bridge', { title: 'Under the bridge', clock: '22:45', light: 'fog-sodium', where: 'bridge-lot', kind: 'street' }, `
> The lot beneath the Golden Gate Bridge: fog, black water and a foghorn every twenty seconds. Sodium lamps make orange bowls in the fog. The south tower goes up out of sight. Jake parks Lucy's car at the edge of the lot. As he gets out, it chirps.
SEDAN: Sentry mode on.
> Mercer is pacing with a package wrapped in brown paper and tape. He hasn't shaved. His collar is soaked through.
MERCER*: It was supposed to be a conversation. Scare him, get the book. He grabbed my arm. I have two kids, man.
JAKE*: Where's Victor?
MERCER*: Cold storage. Price's place on the...
> Headlights swing across the lot.
MERCER*: Get down. Get down!
> Jake drops behind the seawall and starts his phone's recorder. Doug gets out of the car. Ruiz is driving.
// The killing: one shot, no gore, no slow motion. The horror is Doug's calm and the staging afterward.
DOUG*: Ray. Ray. Look at me. Who did you call?
MERCER*: Nobody.
DOUG~: You called the hotel guy. Mateo tells me you've been making calls, and there's a company car over there with its lights off and its little eyes on. What's in your hand?
= was: You called the hotel guy. Mateo tells me you've been making calls, and there's a robot car sitting over there with its hazards on. What's in your hand?
= why: Goonstown C3: Jake came in Lucy's car (the bible's T2: the car remembers), not a robotaxi
MERCER*: Insurance.
DOUG*: Against me? I've been cleaning up your mess all week.
MERCER*: You said nobody gets hurt!
DOUG*: And you shot a grocer. So here we are. You want something, Ray. Say it. Make an arrangement with me.
MERCER*: I want out. I want...
> The foghorn sounds. Doug fires once under it. Mercer falls.
~ 1.2
> Doug takes the package. He draws a second pistol from Mercer's ankle, presses it into Mercer's hand and fires it once out to sea.
DOUG*: He drew. Mateo. You saw him draw.
> Ruiz cannot speak.
DOUG*: Say it back to me.
RUIZ*: He drew.
DOUG*: Good man. Now go find our friend. He's behind something.
> Ruiz sweeps the seawall with a flashlight. The beam finds Jake's face. They look at each other.
~ 1.2
RUIZ*: (calling back) Nothing here.
> Doug walks to the white car. A small red light blinks on its pillar. He leans down to it, nose to the glass.
DOUG*: (to the car) What are you looking at?
> His phone. He straightens before he answers it.
DOUG/hushed: It's done, sir. (beat) The package, yes. (beat) A company car. Mega Corp. Cameras. (beat) Yes, sir. I'll have it brought in.
> Jake can't reach the white car. Mercer's car sits twenty feet away with its door open and the keys in. In the back seat, a child's car seat with a small plush dinosaur.
`);

scene('M10.fog', { title: 'A dead man\'s car', clock: '23:05', light: 'fog-sodium', where: 'bridge-lot', kind: 'chase' }, `
> In motion. Mercer's car, Kessler's Goon car behind, out through the Presidio with the lamps haloed in the fog.
JAKE/hushed: (driving, shaking) Okay. Okay. Chat. I'm in a dead man's car.
JAKE/scared: (he sees it in the mirror) There's a dinosaur. There's a dinosaur in the back.
> Out of the fog behind Kessler, a white car he has never seen: three women in it, white knit balaclavas, three holes each. It comes up past the Goon car like the Goon car is parked.
JAY: (on Kessler's radio, unhurried) Kessler. Pull off. I'm done sending boys.
KESSLER: Three. Two.
WHITEOUT: (on the radio) Go on one, like a grown-up. We have him.
> Kessler's Goon car drops back into the fog. The white car does not. It sits on Jake's bumper, exactly where it wants to be, through two red lights and a turn he didn't signal.
JAKE/scared: Chat. New car. New car. They're wearing white.
> A red light. Kessler's Goon car pulls up beside the white car and Duke climbs out of it, big hands open, to argue. Rocky is out of the white car before he finishes the word "champ". Two moves, and the biggest man in the Goon Squad is on the asphalt looking at the fog.
DUKE/warm: (from the ground, delighted) Ohh! She's good!
ROCKY: Say champ again.
DUKE: (thinking about it) No, ma'am.
// The women are the crew's toughest, on screen: Rocky puts Duke down before she ever faces Mandi.
> She's back in the white car before the light changes. The white car comes off the line ahead of Kessler's and finds Jake's bumper.
ROCKY: (out of the white car's window, to him, grinning) Hi, Hotel.
// The crew's first appearance (the owner's cast decision): the men kept failing, so Jay called in the women. Never "elite": Jay's own words carry it.
> At the Presidio gate the white car simply stops on the line and lets him go, the way a cat lets a mouse go.
WHITEOUT: (on the radio) No-entry sign. We'll see him tomorrow.
`);

scene('N5.ritual', { title: 'Night Five', clock: '02:00', light: '2am', where: 'night-bus', kind: 'ritual' }, `
> At 2 a.m. Jake rides a night bus downtown among cleaners and line cooks, with salt and rust on his hands. A woman asleep against the window with her shoes in her lap. A cook eating rice out of a takeout box with his eyes closed.
> On his phone a police spokesman stands under a banner: OFFICER KILLED, PERSON OF INTEREST SOUGHT. The photograph is Jake's.
ANCHOR: Police are asking the public's help in locating this man, known online as Hotel Guy, in connection with tonight's shooting of an officer.
> The lobby. Ocampo looks at the television over the desk, then at Jake. He does not ask how long. He turns the television off.
OCAMPO/hushed: I didn't see you.
> In Room 1412 Jake chains the door. He copies the recording from his phone to the USB drive in the back of the {PS5}.
JAKE*: (to himself) Nobody searches a {PS}.
> Dana calls from the safe location.
DANA*: Are you hurt?
JAKE*: No. He killed him, Dana. There was a foghorn, and he waited for it.
DANA*: You went alone.
JAKE*: Park was forty minutes out.
DANA*: Then you wait forty minutes! You are going to be somebody's father.
~ 1.0
DANA/hushed: Say something.
JAKE: I'm here. I'm sitting on the floor.
DANA: Stay on the floor.
> He sits on the floor with his back against the bed, facing the door, until the window turns gray.
@ 05:20 The ritual breaks completely: the countdown has stopped being a treat. It is a deadline.
`);

scene('N5.mandi', { title: 'You took my car', clock: '05:22', light: 'dawn', where: 'halcyon', kind: 'call' }, `
> The window is grey. Still on the floor, back against the bed. The phone again: MANDI.
MANDI/angry: You took my car.
JAKE: I took your car.
MANDI: Where's my car?
JAKE: Doug took your car.
MANDI: So you lost my car, to a man who shoots people under bridges, while I was on the phone telling my best friend she'd sell me for a quarter.
JAKE/hushed: (beat) Yes.
MANDI/hushed: (beat, then very quiet) Are you hurt?
JAKE: There's a white car now. Three women. One of them called me Hotel.
MANDI: (a long beat) Ponytail? Grins like she's getting paid twice?
JAKE: You know her?
MANDI: From back home. Everybody on my block knew her. (beat) Jay found her. Of course Jay found her.
// The match planted: Rocky is the one fighter in the city who knows how Mandi fights.
JAKE: No.
MANDI/deadpan: Good. Then I get to hurt you. Tomorrow. Sleep.
`);

scene('N5.lucy', { title: 'Upstairs', clock: '05:31', light: 'dawn', where: 'halcyon', kind: 'cut', room: 'office', note: 'the Act II cliffhanger' }, `
> Lucy's apartment on the hill, 5:31 a.m., the fog going grey against the glass. She has not slept. The suit jacket on a chair. Her laptop: SENTRY UPLOAD COMPLETE · FLEET UNIT 7 · IMPOUND LOT. She looks at the first frame and doesn't press play. Her phone lights: CHIEF CHE.
CHE/hushed: Ms. Navarro. I apologise for the hour. Your company car saw something tonight.
LUCY: I'm aware, Chief.
CHE: I'd like it preserved. The original and any copies. Bring it to me yourself. I'd rather it didn't travel.
LUCY/hushed: (beat; she picks up a pen) Of course, Chief. Where?
CHE/hushed: Upstairs. I'll leave the light on.
> She hangs up. She looks at the photo of two girls laughing under elevated train tracks. She opens a blank document and starts typing. We don't see what. She stands and puts on the jacket. END OF ACT II.
// The voice from the terrace and from behind her call has a name now, for the player and not yet for Jake. And Lucy's "Of course" is the first move of her trap.
`);
