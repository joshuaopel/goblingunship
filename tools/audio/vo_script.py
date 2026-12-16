"""Goblin Gunship VO script source: voices + every line. Writes vo_lines.csv and voices.csv."""
import csv, json, os

OUT = os.path.dirname(os.path.abspath(__file__))

VOICES = [
    # id, name, role, description, ElevenLabs voice-design prompt
    ("vince", "Vince Brassmouth", "Host and announcer",
     "Fifty-something goblin game-show host. Brassy, nasal baritone with a showman's lift on every punchline. Fast and always selling, "
     "with a smarmy warmth and a little cigar rasp. Rolls the R in big moments (\"SCRRRAP HOUR!\"). Close-mic, like an old TV studio.",
     "Middle-aged male cartoon game show host, brassy nasal baritone, fast energetic delivery, big showman exaggeration, slight cigar rasp, smarmy and charming, American, close studio microphone"),
    ("rivet", "Rivet", "Pilot (player)",
     "Young goblin daredevil. Scrappy, quick and sarcastic, with a gravelly squeak that cracks upward when excited. Deadpan under fire. "
     "When rage kicks in he yells properly: raw, hoarse, no polish.",
     "Young adult male cartoon goblin, scratchy gravelly voice with a squeaky edge, cocky and sarcastic, quick deadpan delivery, yells hoarsely when angry, American"),
    ("auntie", "Auntie Sprocket", "Mechanic",
     "Old goblin mechanic who raised half the pit crew. Smoky alto, warm but scolding, with a wheezy chuckle. Speaks a beat slower than everyone else "
     "and takes every scratch on the gunship personally.",
     "Elderly female cartoon goblin mechanic, smoky raspy alto, warm and scolding, wheezy chuckle, slow deliberate delivery, Southern American lilt"),
    ("producer", "The Producer", "Unseen show producer (intercom)",
     "Never seen. Speaks over the studio intercom: low, calm, quietly menacing, a little bored. The joke is that he sabotages the contestant to "
     "keep ratings up. Process with intercom EQ and a light crackle.",
     "Middle-aged male, low calm voice, quietly menacing and bored, dry corporate tone, slow, slightly whispery, as if over an old intercom"),
    ("sisters", "The Sprocket Sisters", "Dancers (trio)",
     "Three goblin showgirls who chant in unison: bright, bubbly, perfectly synced cheerleader energy. Record one voice and layer it three times "
     "with small pitch and timing offsets.",
     "Young female cartoon cheerleader, bright bubbly high energy, chanting, enthusiastic, American"),
    ("adguy", "Ad Announcer", "Commercial-break voice",
     "Smooth 1950s sponsor announcer. Deep, rich and too sincere, reading fine print at double speed at the end of each ad.",
     "Deep smooth male 1950s radio commercial announcer, rich warm baritone, overly sincere, polished mid-century advertising voice"),
    ("wasp", "Tin Wasp", "Flying enemy squad leader",
     "Mercenary insect-bot. High, buzzy and smug, like a toll collector with wings. Add a ring-mod or bit-crush buzz in post.",
     "High-pitched smug male robot insect, buzzy nasal voice, fast mercenary attitude, cartoon villain"),
    ("kamikaze", "Kamikaze Goblin", "Suicide-run enemy",
     "Unhinged little goblin strapped to a barrel of powder. Shrill, giggly, way too happy. Every line ends in a cackle or a scream.",
     "Small male cartoon goblin, shrill manic voice, giggling, unhinged cheerful, screams and cackles"),
    ("grunt", "Goblin Grunts", "On-foot enemies (3 voices)",
     "Rank-and-file goblin guards for the on-foot sections. Short barks and yelps: dim, loud, easily startled. Use three different "
     "voices so a group doesn't sound cloned.",
     "Male cartoon goblin henchman, dim loud gruff voice, short barked shouts, comedic"),
    ("rival", "Gearjaw", "Rival pilot (Hostile Takeover)",
     "Owner of the chopper Rivet steals. Whiny, entitled, and outraged that anyone would touch his ride.",
     "Male cartoon goblin, whiny entitled nasal voice, outraged and petulant, fast"),
    ("furnace", "The Walking Furnace", "Boss 1",
     "Huge walking boiler. Deep, slow and rumbling, every word like coal shovelled into a fire. Add low roar and hiss under it.",
     "Huge deep rumbling monster voice, very slow, booming bass, gravelly, menacing, fire and steam"),
    ("crusher", "The Crusher", "Boss 2 (tank)",
     "Tread-tank boss. Flat, grinding monotone of a bouncer who has said 'no' a million times. Mechanical clanks between words.",
     "Deep male tough guy, flat grinding monotone, slow, gravelly bouncer voice, intimidating, mechanical"),
    ("zeppelin", "Captain Gasbag", "Boss 3 (airship captain)",
     "Pompous aristocrat who commands the Zeppelin. Plummy, puffed-up and theatrical, collapsing into panic as the ship deflates.",
     "Pompous upper-class British male aristocrat, plummy theatrical voice, puffed-up self-importance, becomes panicked"),
    ("crowd", "Studio Crowd", "Walla and chants",
     "Not a voice actor. Generate as crowd SFX: a goblin studio audience cheering, booing, gasping and chanting. Keep it in a separate bus from the dialogue.",
     "(use sound-effect generation, not a voice)"),
]

# id suffix, character, trigger, when it plays, line, delivery, status
L = []
def add(char, trig, when, lines, deliv='', status='new'):
    if isinstance(lines, str):
        lines = [lines]
    for i, ln in enumerate(lines, 1):
        L.append([f"vo_{char}_{trig.replace('.', '_')}_{i:02d}", char, trig, when, ln, deliv, status])

# ---------------- show framing ----------------
add('vince', 'title', 'Title screen (once per visit)', ["Goblin Gunship! Steam and Scrap!", "It's SCRAP HOUR!"], 'Big, booming; the title sting.')
add('vince', 'intro', 'TV cold open, line 1', "Gooood evening, Copperworks! It's time for... SCRAP HOUR!", 'Huge build on "Gooood", pause before SCRAP HOUR.', 'existing')
add('vince', 'intro', 'TV cold open, line 2', "Tonight's contestant: one goblin, one gunship, and absolutely NO insurance!", 'Rapid-fire, gleeful on NO insurance.', 'existing')
add('vince', 'intro', 'TV cold open, line 3', "Give it up for the lovely Sprocket Sisters!", 'Showman presenting.', 'existing')
add('vince', 'intro', 'TV cold open, line 4', "Pilot... START! YOUR! ROTORS!", 'Each word a hit; last word stretched.', 'existing')
add('sisters', 'intro', 'Cold open, during dancers', ["SCRAP! HOUR! SCRAP! HOUR!", "Two, four, six, eight, who do we incinerate?"], 'Unison cheer, layered three times.')
add('crowd', 'intro', 'Cold open bed', ["Crowd roars and chants \"SCRAP! HOUR!\"", "Crowd applause swell, whistles"], 'Crowd SFX.')
add('vince', 'run.start', 'First seconds of a run', ["Tonight's grand prize: getting back down.", "Contestant is airborne! Our lawyers are crying!", "Rotors up, standards down, folks!"], 'Bright, quick.', 'mixed')
add('vince', 'level.card', 'Level title card: Copperworks', "Round one: THE COPPERWORKS! Mind the pipes, they bite!", 'Card read, punchy.')
add('vince', 'level.card', 'Level title card: Mosswater', "Round two: MOSSWATER! Smells like victory. And swamp.", 'Card read.')
add('vince', 'level.card', 'Level title card: Slag Spire', "Final round: SLAG SPIRE! It's hot, it's molten, it's sponsored!", 'Card read, peak energy.')

# ---------------- bosses ----------------
add('vince', 'boss.intro', 'Boss host card: Walking Furnace', "Give it up for the Walking Furnace. Not literally.", 'Grand, then a dry aside.', 'existing')
add('vince', 'boss.intro', 'Boss host card: Crusher', "Give it up for the Crusher! It's asking for your helicopter.", 'Grand presenter.', 'existing')
add('vince', 'boss.intro', 'Boss host card: Zeppelin', "It's the Zeppelin! Mind the hot air. Most of it's mine.", 'Grand, self-deprecating wink.', 'existing')
add('furnace', 'boss.taunt', 'Walking Furnace enters', ["MORE... COAL.", "I WILL... SMELT... YOU."], 'Slow, booming; roar under it.')
add('furnace', 'boss.half', 'Walking Furnace at half health', "MY... PILOT LIGHT...!", 'Pained rumble.')
add('furnace', 'boss.die', 'Walking Furnace destroyed', "Ohhh... I'm... going out...", 'Fading, a dying ember.')
add('crusher', 'boss.taunt', 'Crusher enters', ["You're not on the list.", "Nobody gets past the Crusher."], 'Flat bouncer monotone.')
add('crusher', 'boss.half', 'Crusher at half health', "That's... gonna leave a dent.", 'Monotone, slightly hurt.')
add('crusher', 'boss.die', 'Crusher destroyed', "Fine. You're on the list.", 'Defeated monotone.')
add('zeppelin', 'boss.taunt', 'Zeppelin enters', ["Hah! Peasants in a flying teapot!", "Bombardiers! Rain upon the rabble!"], 'Plummy, theatrical.')
add('zeppelin', 'boss.raid', 'Zeppelin drops out of view for a bombing run', "From above, you cads! Bombs away!", 'Gleeful aristocrat.')
add('zeppelin', 'boss.half', 'Zeppelin at half health', "We're losing altitude! And dignity!", 'Rising panic.')
add('zeppelin', 'boss.die', 'Zeppelin destroyed', "I'll be writing to your MOTHER!", 'Shriek as it deflates.')
add('vince', 'boss.raid', 'Boss leaves the screen to bomb from above', "He's gone up top, folks! Watch the shadows — LOOK OUT BELOW!", 'Urgent.', 'existing')
add('vince', 'boss.half', 'Boss at half health', ["It's leaking, folks! That's either great or terrible!", "Halfway there! Somebody get a bucket!"], 'Excited.', 'mixed')
add('vince', 'boss.die', 'Boss destroyed', ["DOWN SHE GOES! Somebody call the insurance company... oh wait, we ARE the insurance company!", "KA-BLOOEY! That's going on the highlight reel!"], 'Explosive glee.')
add('crowd', 'boss.die', 'Boss destroyed', "Crowd erupts: cheers, horns, stomping", 'Crowd SFX.')

# ---------------- show twists, ratings, forks ----------------
add('vince', 'twist.heat', 'Turn Up the Heat segment', ["Let's TURN UP THE HEAT!!", "Somebody crank the furnace! It's HEAT TIME!"], 'Peak hype.', 'mixed')
add('vince', 'twist.bonus', 'Bonus Round segment', ["BONUS ROUND! It's raining scrap, folks! Grab it before the floor does!", "BONUS ROUND! Free scrap! Legally free!"], 'Peak hype.', 'mixed')
add('vince', 'twist.double', 'Double Points segment', ["DOUBLE POINTS! Our accountant just fainted.", "Everything counts DOUBLE! Even the mistakes!"], 'Peak hype.', 'mixed')
add('vince', 'fork', 'Route fork appears', ["Door number one or door number two, folks! One's got prizes. One's got... fewer explosions.", "Left or right? Choose wisely! Or don't, it's funnier."], 'Teasing.', 'mixed')
add('vince', 'ratings.prime', 'Ratings hit PRIME TIME', ["We're in PRIME TIME, baby! Sponsors, open those wallets!", "The ratings are ON FIRE! Not the studio. Probably."], 'Ecstatic.', 'mixed')
add('vince', 'ratings.low', 'Ratings tanking', ["Ratings are tanking! The producer's sending in some friends!", "Folks are changing the channel! Do something EXPLODY!"], 'Nervous showman.', 'mixed')
add('producer', 'ratings.low', 'Plays after Vince, ratings tanking', ["Send in the friends.", "Release the hornets. The tin ones."], 'Calm, menacing, intercom.')
add('producer', 'ratings.prime', 'After PRIME TIME', "Good. Keep him alive. For now.", 'Calm, intercom.')

# ---------------- altitude ----------------
add('vince', 'sky.up', 'Climb into the sky map (with white flash)', ["Let's take this show to HIGHER ELEVATION!", "UP, UP and OVER BUDGET!"], 'Soaring.', 'mixed')
add('vince', 'sky.down', 'Dive back to the ground', ["Back to the ground floor, folks! Mind the landing!", "Coming in hot! As in, actually on fire!"], 'Urgent, playful.', 'mixed')

# ---------------- Hostile Takeover (on foot) ----------------
add('vince', 'foot.sabotage', 'Gunship sabotaged, forced landing', "Uh-oh! Looks like SOMEBODY cut our contestant's fuel line. No idea who. Definitely not the producer.", 'Fake innocent.', 'existing')
add('producer', 'foot.sabotage', 'Right after Vince', "Oops.", 'Deadpan, intercom.')
add('vince', 'foot.start', 'Rivet steps out of the gunship', "Our pilot's on foot, folks! The only way out is THEIR gunship — and they want it back!", 'Hype.', 'existing')
add('rivet', 'foot.start', 'Rivet lands on foot', ["Great. Cardio.", "I'm a PILOT, not a pedestrian!"], 'Grumbling.')
add('grunt', 'foot.spot', 'Grunt spots Rivet', ["HEY! You!", "Intruder! I think!", "Get 'im!"], 'Barked, three different voices.')
add('grunt', 'foot.hit', 'Grunt is hit', ["OW!", "Not the face!", "Ow! Ow! Ow!"], 'Yelps.')
add('grunt', 'foot.die', 'Grunt defeated', ["I quit!", "Tell my mum...", "Worth it!"], 'Comic collapse.')
add('rival', 'foot.rival', 'Rival chopper revealed', "Hey! That's MY chopper! I just waxed it!", 'Outraged.')
add('rivet', 'foot.win', 'Rivet steals the chopper', ["Finders keepers!", "Nice ride. I'll take it."], 'Smug.')
add('rival', 'foot.win', 'After the steal', "I'm calling the cops! ...We don't have cops.", 'Whiny then deflated.')
add('vince', 'foot.win', 'Steal complete', "GRAND THEFT GUNSHIP! I didn't see that. My lawyer didn't see that.", 'Gleeful.', 'existing')

# ---------------- Rivet barks ----------------
add('rivet', 'rage.start', 'Rage mode', ["NOBODY scrapes this chopper but ME!", "THAT'S IT! EVERYBODY OUT OF MY SKY!"], 'Hoarse yell.', 'mixed')
add('rivet', 'enemy.nearMiss', 'Bullet just misses', ["That was on purpose. The second one wasn't.", "Missed me! Mostly!", "Whoa, that one had my name on it!"], 'Quick, shaky.', 'mixed')
add('rivet', 'pickup.spread', 'Spread-shot power-up', ["Now it's a three-barrel safety violation.", "More barrels, more problems. For THEM."], 'Delighted.', 'mixed')
add('rivet', 'pickup.power', 'Power level up', ["Oh, that's the good stuff.", "Feels like... violence!"], 'Excited.')
add('rivet', 'pickup.bomb', 'Bomb picked up', ["Boiler bomb! Handle with... no, just throw it.", "Ooh, a spicy one."], 'Gleeful.')
add('rivet', 'pickup.shield', 'Shield picked up', ["Shield's up! Courage pending.", "Bubble wrap! My favourite."], 'Relieved.')
add('rivet', 'bomb.drop', 'Bomb dropped', ["FIRE IN THE HOLE!", "Catch!", "Bombs away!"], 'Shouted, quick.')
add('rivet', 'shield.pop', 'Shield breaks', ["Shield's gone. Courage is next.", "Ah. That was the expensive part."], 'Dry.', 'mixed')
add('rivet', 'chain.max', 'Kill chain maxed', ["I'm on FIRE! Not literally! ...Hang on.", "Can't stop! Won't stop! Brakes are broken!"], 'Manic.')
add('rivet', 'chain.broken', 'Kill chain broken', ["Aw, scrap.", "There goes the streak."], 'Deflated.')
add('rivet', 'run.death', 'Run lost', ["Put 'wind' on the insurance form.", "I meant to do that. All of it."], 'Dazed.', 'mixed')
add('rivet', 'alt.bark', 'Random bark (quiet moments)', ["It's not a leak. It's a feature.", "If it's got a warranty, aim for that."], 'Casual.', 'existing')

# ---------------- Auntie ----------------
add('auntie', 'pickup.repair', 'Repair pickup', ["That tape is load-bearing now.", "Hold still, sugar. This won't hurt. Much."], 'Warm, chuckling.', 'mixed')
add('auntie', 'hull.damage', 'Gunship takes a hit', ["Not the paint job! I JUST did the paint job!", "I heard that from the pit, baby!"], 'Scolding.', 'mixed')
add('auntie', 'hull.low', 'Hull critical', ["Honey, she's holding together with prayers and gum!", "One more hit and you're walking home!"], 'Worried.')
add('auntie', 'level.clear', 'Level cleared', ["Held together! Mostly by spite, but held!", "Bring her in, sugar. I'll get the hammer."], 'Proud.', 'mixed')
add('auntie', 'alt.bark', 'Random bark', "That part's been missing since Tuesday.", 'Wheezy laugh.', 'existing')
add('vince', 'hull.low', 'Hull critical', ["Good news! You can see daylight through it.", "That chopper's more hole than helicopter!"], 'Gleeful.', 'mixed')
add('vince', 'alt.bark', 'Random bark', "That was dangerously close to competence!", 'Shocked delight.', 'existing')

# ---------------- enemies ----------------
add('wasp', 'wave.ambush', 'Ambush wave', ["Surprise! We charge by the bullet!", "Toll booth's open! Pay up!"], 'Smug buzz.', 'mixed')
add('wasp', 'wave.elite', 'Elite wave', ["The premium package has arrived!", "Platinum-tier stinging, coming up!"], 'Smug buzz.')
add('kamikaze', 'wave.kamikaze', 'Kamikaze wave', ["I don't have a plan! I have a FUSE!", "Wheeeee-hee-hee!"], 'Shrill, cackling.', 'mixed')

# ---------------- end of level, recap, end of run ----------------
add('vince', 'recap', 'End-of-level recap video (over the airship explosion)', [
    "Let's go to the replay! Our contestant lines up the shot... the Zeppelin doesn't see it coming... and... KA-BLOOEY! Absolute textbook demolition, folks!",
    "Look at that! Ten thousand cubic feet of hot air, and not ONE of them was mine! What a round!"], 'Sportscaster replay energy; slows down on the build-up, explodes on KA-BLOOEY.')
add('vince', 'level.clear', 'Level clear bumper', ["And THAT's a round! Don't touch that dial!", "Still airborne! Mostly!"], 'Upbeat.')
add('vince', 'run.win', 'Run won', ["Congratulations! You now owe us one helicopter.", "A WINNER! Please collect your prize at the door. The door is also on fire."], 'Triumphant.', 'mixed')
add('vince', 'run.death', 'Game over', ["And that's the show! Tune in next week for another contestant!", "Ooh, so close! Well, not really. Next!"], 'Mock sympathy.')
add('vince', 'best', 'New high score', "A NEW RECORD! Somebody tell the record!", 'Big.')
add('vince', 'continue', 'Continue screen', "Another go? The meter's running!", 'Inviting.')
add('vince', 'pause', 'Pause', "We'll pause for station identification!", 'Quick aside.')

# ---------------- commercial breaks ----------------
add('vince', 'ad.out', 'Going to a commercial break', ["Stay right there! We'll be back after these messages!", "Quick word from our sponsors, who are definitely real!"], 'Showman.')
add('vince', 'ad.in', 'Back from the break', ["And we're BACK!", "Welcome back to SCRAP HOUR!"], 'Burst of energy.')
add('adguy', 'ad.spot1', 'Commercial: Rustbuster Tonic', "Rustbuster Tonic. For when your joints squeak and your engine weeps. Rustbuster: drink it, or pour it on your gears. We don't judge. Side effects may include sparks, sparkles and spontaneous tap dancing.", 'Smooth, sincere; last sentence twice as fast.')
add('adguy', 'ad.spot2', 'Commercial: Gnasher Gum', "Gnasher Gum. Chew the flavor. Chew the wrapper. Chew the table. Gnasher: the gum that chews back. Not suitable for anyone with teeth.", 'Smooth, sincere; fine print fast.')
add('adguy', 'ad.spot3', 'Commercial: Copperworks Mutual', "Copperworks Mutual Insurance. We cover everything. Except fire, explosions, gunships, goblins, weather and Tuesdays. Copperworks Mutual: we're here for you. Mostly.", 'Warm, reassuring; tiny hesitation on Mostly.')

FIELDS = ['file_id', 'character', 'trigger', 'when_it_plays', 'line', 'delivery', 'status']
with open(os.path.join(OUT, 'vo_lines.csv'), 'w', newline='') as f:
    w = csv.writer(f); w.writerow(FIELDS); w.writerows(L)
with open(os.path.join(OUT, 'voices.csv'), 'w', newline='') as f:
    w = csv.writer(f); w.writerow(['voice_id', 'character', 'role', 'voice_description', 'elevenlabs_voice_design_prompt']); w.writerows(VOICES)
json.dump({'voices': [dict(zip(['id', 'name', 'role', 'description', 'design_prompt'], v)) for v in VOICES],
           'lines': [dict(zip(FIELDS, r)) for r in L]}, open(os.path.join(OUT, 'vo_script.json'), 'w'), indent=1)
from collections import Counter
print(len(L), 'lines;', Counter(r[1] for r in L))
print('chars', sum(len(r[4]) for r in L))
