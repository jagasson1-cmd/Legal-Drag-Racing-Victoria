# Car specs and where they come from

## The eight everyday cars

What the figures for the eight cars added in December 2026 rest on. Gear speeds are worked out in `js/data/vehicles.js`
from `GEARING`, the redline and the tyre size. "Confirmed" means a published source for that model; "closest" means a
source for a near relative; "estimate" means no source was found.

| Car | Power, torque, weight | Manual ratios | Automatic ratios | Tyre |
|---|---|---|---|---|
| Hyundai Excel X3 1.5 | Confirmed (carsales/RedBook) | Closest: 1997 US Accent 1.5 for 1st, 2nd and final drive (carspecs.us); 3rd to 5th from an owners' forum | Confirmed for the 1997 US Accent 1.5 (thecarconnection.com) | 175/70R13 |
| Holden Barina City SB | Confirmed (carsales, whichcar) | Closest: Opel Corsa B F13 close-ratio box fitted with the same 60 kW engine (corsasport.co.uk, allcorsa.co.uk) | Estimate | 165/70R13 |
| Ford Laser KJ 1.6 | Confirmed (carsales, whichcar) | Closest: Mazda 323 1.6 (carspecsdata.com), final drive estimated at 4.105 | Closest: 1998 Mazda Protege 1.5 (carspecs.us, protegefaq.net) | 185/65R14 |
| Nissan Pulsar N15 1.6 | Confirmed (carsales) | N15 GA16DE box as listed by owners (micra.org.uk); another list gives 3.333 / 1.955 | Closest: 2000 Almera 1.8 (nissannews.com) | 175/65R14 |
| Toyota Camry SXV20 2.2 | Confirmed (carexpert) | Confirmed for the 1997 US Camry 2.2 (carspecs.us) | Closest: 1996 US Camry 2.2 (toyotanation.com) | 185/75R14 |
| Mitsubishi Magna TJ 3.5 | Confirmed (carsales) | Confirmed (mitsipedia.info, F5M51) | Closest: 3.0 litre Magna (mitsipedia.info, F4A51) | 205/65R15 |
| Toyota HiLux Workmate 2.7 | Confirmed (carsales, carexpert) | Confirmed (Toyota Australia 4x2 brochures, 2010 and 2014) | Not offered in the game | 205/70R15 |
| Volkswagen Beetle 1600 (1302 S) | Net DIN figures: 50 bhp, 106 Nm, 870 kg (carfolio.com) | Confirmed, code AH, 1968 to 1972 (volksconversions.com.au) | Not offered in the game | about 25 in |

The Beetle was first entered with 57 hp, a gross figure. Drag: Barina 0.35 (auto-data.net) and Beetle 0.41 (a rally
homologation listing) are published; the rest are estimates.

Still estimates for all eight: redline, power band, grip, tuning value, reliability, converter stall speed and price.

Published performance used as a sense check, not as an input: Camry CSi manual 0-100 in 11.2 s (carexpert); 2002 Magna
Executive automatic 15.6 s quarter mile and 1995 Accent 1.5 GLS 17.8 to 18.1 s (automobile-catalog.com simulations);
1971 Super Beetle 0-60 mph in 16.4 s (junkyardmob.com).

## Gearing for the common older cars

Only the gearing changed for these cars. Their power, weight, redline, tyre size and quarter-mile times are as before.

| Car | Manual | Automatic |
|---|---|---|
| Commodore V6 (VY) | Confirmed: Getrag 260 (HandWiki, vaber.au), 3.08 diff | Confirmed: 4L60-E (vaber.au), 3.08 diff |
| Commodore VN V6 | Confirmed (uniquecarsandparts.com), 3.08 diff | Confirmed (same) |
| Commodore VS SS 5.0 | Closest: VN SS V8 five-speed and 3.45 diff (uniquecarsandparts.com) | Closest: VN automatic and 3.08 diff |
| Commodore VT SS LS1 | Confirmed: T56, 3.46 diff (vaber.au) | Confirmed: 4L60-E, 3.07 diff (vaber.au) |
| Commodore SS LS1 | Closest: VT T56; 3.46 diff from owners (justcommodores.com.au) | Closest: VT 4L60-E; 3.08 diff from owners |
| Commodore VE SV6 | Aisin AY6 as listed for Holden (Wikipedia), 3.27 diff for all V6s (goauto.com.au) | Closest: 6L50 in the 2010 Camaro (camaro5.com), 3.27 diff |
| Falcon EF XR6 | Closest: EL XR6 T5 (aussiev8.com.au), 3.23 diff from owners (fordforums.com) | BTR four-speed (pcmtec.com), 3.08 diff from owners |
| Falcon AU XR6 | As the EF | As the EF |
| Falcon BA XR6 | Closest: EL XR6 T5; 3.45 diff from owners (fordxr6turbo.com) | BTR four-speed; 3.23 diff (goauto.com.au on the XR range, and a BA spec list on tapatalk.com) |
| Falcon XR6 Turbo | T56 ratios from owners (fordxr6turbo.com), 3.73 diff confirmed (goauto.com.au) | Confirmed: ZF six-speed, 2.73 diff (Ford launch details, nextcar.com.au) |
| Falcon V8 Boss 260 | Confirmed: TR-3650 (Transmission Digest), 3.23 diff (goauto.com.au) | BTR four-speed; 3.23 diff (goauto.com.au on the XR range) |
| Corolla 1.8 | 2003 on, 1ZZ-FE C59 (spyderchat.com) | 2005 Corolla (ecomodder.com) |
| Civic B16A2 | Confirmed by several sources: S4C (goo-net-exchange.com, honda-tech.com) | Not sold in the game |
| Lancer 2.0 | US Lancer F5M42 from owners (evolutionm.net) | Confirmed: 2004 US Lancer 2.0 (thecarconnection.com) |
| WRX EJ205 | Confirmed (cars101.com, oakos.com) | Confirmed (same) |

Check: the VN manual works out at 67, 109, 168 and 217 km/h in the first four gears. Published figures are 64, 105, 162
and 208 km/h (uniquecarsandparts.com).

## Gearing for the second batch

Again only the gearing changed. "Catalogue" means the Japanese factory figures on goo-net-exchange.com or carfromjapan.com.

| Car | Manual | Automatic |
|---|---|---|
| Mazda MX-5 NB 1.8 | Confirmed, 4.1 diff (mx5oc.co.uk) | Confirmed: 2002 US brochure, 4.1 diff |
| Golf GTI Mk5 | Confirmed: VW figures posted on golfmkv.com | DSG, same source |
| Hyundai i30 N | Confirmed (Hyundai Australia) | Confirmed: eight-speed N DCT (Hyundai Australia) |
| Focus XR5 Turbo | Confirmed (Ford specification sheet, australiancar.reviews) | Not sold in the game |
| Silvia S15 | Confirmed: catalogue | Ratios from a 200SX test (otoreview.blogspot.com); diff assumed to match the manual |
| Supra 2JZ-GE | Confirmed: catalogue | Confirmed, 4.083 diff (toyota-supra.info) |
| Soarer 1JZ-GTE | Not sold in the game | Confirmed: catalogue, 1997 on |
| Lexus IS200 | Confirmed (carpages.co.uk) | Closest: the other Toyota four-speeds; diff as the manual |
| Monaro VZ | Confirmed: M12 gearbox (australiancar.reviews) | Closest: 4L60-E ratios; 3.46 diff confirmed (carfolio.com) |
| BA Fairmont Ghia V8 | Not sold in the game | Closest: the six-cylinder BTR ratios; 3.23 diff confirmed (goauto.com.au) |
| Starlet GT Turbo | Closest: Glanza V catalogue, same engine | Closest: Glanza V catalogue |
| MR2 Turbo | Confirmed: catalogue | No turbo automatic was found, so it is no longer sold with one. Cars already owned keep theirs |
| Chaser JZX100 | Confirmed: catalogue | Confirmed: catalogue |
| Skyline R33 GTS-t | Confirmed: catalogue | Owners (sau.com.au), with first gear taken from the R34 catalogue |
| Skyline R34 GT-T | Confirmed: catalogue | Closest: R34 25GT catalogue |
| Nissan 350Z | Confirmed: Nissan UK specification sheet | Confirmed for 1st to 4th (new-cars.com, nicoclub.com); 5th is an estimate |
| Lancer Evo VIII | Confirmed: catalogue | No source found, original figures stay |
| Mazda RX-8 | Confirmed (thecarconnection.com) | No source found, original figures stay |

The Golf GTI and i30 N gearboxes use two final drives, so their higher gears are converted to one.

## Gearing for the last batch

Again only the gearing changed, except that the Volvo S60 T5 manual is now a six-speed.

| Car | Manual | Automatic |
|---|---|---|
| Patrol GQ 4.2 | Confirmed (patrol4x4.com, service manual on scribd.com), 4.111 diff | Confirmed; 3.9 diff from owners (patrol4x4.com) |
| LandCruiser 80 4.5 | Closest: the turbo-diesel H151F (automatictransmission.com.au). The H150F has a lower first and second. 4.1 diff | Confirmed: A442F (tlcwiki.com, hgmelectronics.com), 4.1 diff |
| LandCruiser 100 V8 | Not sold in the game | Confirmed: five-speed, 4.1 diff (Toyota, goo-net-exchange.com) |
| Patrol GU 4.8 | Confirmed, 4.375 diff (nextcar.com.au; 2002 brochure on bigredphotographics.com) | Confirmed, 3.545 diff (same) |
| BMW M3 E46 | Confirmed, 3.62 diff (autoevolution.com, moreheadspeedworks.com) | SMG, same ratios |
| BMW M5 E60 | Not sold in the game | Confirmed: SMG III, 3.62 diff (BMW, australiancar.reviews) |
| Mercedes C63 | Not sold in the game | Confirmed, 2.85 diff (press release on mbworld.org) |
| Chrysler 300C SRT8 | Not sold in the game | Confirmed, 3.06 diff (Chrysler) |
| Commodore VL Turbo | Confirmed: Nissan MX7 gearbox, 3.45 diff (Gregory's manual, quoted on forum.r31skylineclub.com) | Confirmed: Jatco four-speed (VL service manual on scribd.com), 3.45 diff |
| Torana SL/R 5000 | Confirmed, 2.78 diff (uniquecarsandparts.com.au) | Closest: LJ Tri-Matic; 2.78 diff confirmed |
| Charger E49 | Confirmed: Borg-Warner four-speed (uniquecarsandparts.com), 3.5 diff (1972 road test, chargerclubofwa.asn.au). A 3.23 diff was also listed (htcansw.org.au) | The E49 was four-speed only |
| Falcon XY GT | Confirmed, 3.25 diff (Wikipedia, gtclubsa.com.au) | Confirmed: FMX; 2.75 diff |
| BMW 335i | Confirmed, 3.08 diff (moreheadspeedworks.com, carfolio.com) | Owners, 3.46 diff (e90post.com) |
| BMW 130i | Closest: 328i, same gearbox family (e90post.com); 3.23 diff confirmed (carfolio.com) | Confirmed: ZF six-speed, 3.636 diff (catalogue). Another gearbox was also fitted in some years |
| Audi S3 8P | Confirmed, both diffs (Audi UK, 2006) | Confirmed: S tronic, both diffs (Audi Australia, 2009) |
| Golf R Mk6 | Closest: Audi S3 | Closest: Audi S3 |
| Megane RS 250 | Confirmed from tooth counts (renaultsportclub.co.uk, meganesport.net) | Not sold in the game |
| Volvo S60 T5 | Confirmed: six-speed from 2005, 4.0 diff (volvoclub.org.uk) | Confirmed, 2.44 diff (same) |
| Audi RS4 B7 | Confirmed, 4.111 diff (Audi) | Not sold in the game |
| Territory Turbo | Not sold in the game | Falcon XR6 Turbo ZF ratios; 3.46 diff confirmed (scoop.co.nz) |
| Adventra V8 | Not sold in the game | Confirmed, 3.46 diff (Holden brochure) |

The S3 and Golf R gearboxes also use two final drives.

## The rare cars at Avalon

In `js/data/avalon-cars.js`, apart from `CARS`. Every figure came from search extracts, not full pages.

| Car | Power and weight | Ratios | Drag |
|---|---|---|---|
| DeLorean DMC-12 | Published (motormatchup.com, auto-data.net) | Published (deloreandirectory.com, supercars.net) | 0.34 (auto-data.net) |
| Lotus Esprit S1 | Published (supercars.net; weight media.lotuscars.com) | Estimate: the Citroen SM gearbox it used | Estimate |
| Holden VL SS Group A SV | Published (walkinshaw.net; weight australiancar.reviews, other sources are lighter) | Final drive published (walkinshaw.net); gears estimated as an ordinary T5 | 0.32 (australiancar.reviews) |
| Porsche 911 Turbo 3.0 | Published (ultimatespecs.com; weight auto-data.net, 1,140 to 1,195 kg) | Final drive published (stuttcars.com); gears estimated | Estimate |
| Honda NSX | Published (acuranews.com) | Published (acuranews.com) | 0.32 (acuranews.com) |
| Lamborghini Countach LP500 S | Published (ultimatespecs.com) | Published (lambocars.com) | 0.42 (autozine.org) |
| Porsche 959 | Published (wikipedia.org; weight stuttcars.com, road tests were heavier) | Estimate | 0.31 (auto-data.net) |
| HSV GTSR W1 | Published (caradvice.com.au; weight carsguide.com.au) | Published (hsv.com.au) | Estimate |
| Jaguar XJ220 | Published (wikipedia.org) | Published (supercars.net) | 0.36 (motormatchup.com) |

Still estimates for all nine: grip, power band and tyre diameter; and the redline, except the Jaguar, the 959 and the HSV.

## Modern and hot hatch cars

Five cars added in late December 2026.

| Car | Power, torque, weight | Ratios | Tyre |
|---|---|---|---|
| Ford Laser TX3 Turbo 4WD | Published: 117 kW, 206 Nm, 1,165 kg (carsales, carsguide; other listings give 1,145 to 1,180 kg) | Closest: Mazda Familia GT-X with the same engine (goo-net-exchange.com) | 195/60R14 |
| Hyundai Veloster SR Turbo | Published: 150 kW, 265 Nm, 1,277 kg (carsales) | Manual and automatic from Australian specification listings (velosterturbo.org), manual checked against a later Hyundai Australia sheet | 215/40R18 |
| Toyota 86 | Published: 147 kW, 205 Nm, 1,257 kg (carsales; Toyota gives 1,222 kg) | Confirmed, 4.1 diff (Toyota UK sheet, carexpert) | 215/45R17 |
| BMW 135i (N54) | Published: 225 kW, 400 Nm, 1,485 kg (goauto) | Published (jbcarpages.com), manual diff 3.08 (carfolio.com) | 245/35R18 |
| Kia Stinger GT | Published: 272 kW, 510 Nm, 1,780 kg (Kia) | Confirmed, eight-speed automatic only (kiapressoffice.com) | 255/35R19 |

Drag is published for the 86 (0.27) and the 135i (0.33). Redline is published for the 86 and the Stinger; the Laser's
comes from an owner list.

Still estimates for all five: grip, power band, tuning value, reliability, converter stall speed and price; and drag for the
Laser, Veloster and Stinger, and redline for the Veloster and 135i.

Quarter-mile check. "Game" is a typical stock run by a computer driver.

| Car | Game | Road test |
|---|---|---|
| Laser TX3 Turbo 4WD | 15.1 | 15.5 (Wheels, quoted on an owners' forum) |
| Veloster SR Turbo | 15.2 manual, 15.0 automatic | 15.3 (Motor) |
| Toyota 86 | 15.3 manual, 15.6 automatic | None found; 0-100 km/h in 7.4 to 7.8 s suggests low to mid 15s |
| BMW 135i | 13.2 manual, 13.4 automatic | 13.3 estimated (Car and Driver), 14.0 (Motor) |
| Stinger GT | 13.0 | 12.9 to 13.1 (Car and Driver, MotorWeek, Motor Trend) |

The 135i and Stinger converters are set at 2,000 and 1,700 rpm. Both engines make full torque very low, and with a higher
converter the game reads a full-stall launch as wheelspin, which costs nearly two seconds. Computer drivers now back off
when that would happen.

## Aussie muscle cars

| Car | Power, torque, weight | Ratios | Tyre |
|---|---|---|---|
| Ford Falcon G6E Turbo (FG) | Published: 270 kW, 533 Nm, 1,789 kg (goauto) | ZF automatic only, as the BF Falcon (nextcar.com.au), 2.73 diff | 245/40R18 (carsales) |
| FPV F6 Typhoon (BF) | Published: 270 kW, 550 Nm, 1,805 kg (goauto, carfolio) | T56 as listed by owners (fordforums.com, fordxr6turbo.com), 3.73 diff confirmed (australiancar.reviews); ZF as above | about 25.7 in |
| FPV F6 (FG) | Published: 310 kW, 565 Nm (drive.com.au); 1,804 kg (aussiefords.com; others give 1,771 to 1,815) | TR-6060 as the FG XR6 Turbo (Wikipedia), 3.73 diff; ZF with 2.73 diff (aussiefords.com, which lists second as 1.87) | 245/35R19 |
| HSV Maloo R8 (VE) | Published: 307 kW, 550 Nm (HSV), 1,832 kg (carfolio.com) | Confirmed, both gearboxes and diffs (HSV) | 275/35R19 rear |
| Ford Cortina TD 4.1 | Published gross figures: 155 hp, 325 Nm (automobile-catalog.com); 2,580 lb and 2.76 diff from a test of the earlier TC (buysellcortina.co.uk) | Single rail four-speed from an owners' list, 2.84 first seen in the Cortina six (ozfalcon.com.au); automatic is the Borg-Warner 35 at 2.39 and 1.45 (rwautoclassics.com, from the Falcon XD figures); the FMX is 2.40 and 1.47 and the C4 2.46 and 1.46 | 175 x 13 |

The Cortina uses a gross power figure, as the Torana, Falcon GT and Charger here do. No net figure was found.

Still estimates for all five: drag, grip, power band, tuning value, reliability, converter stall speed and price; and redline.

| Car | Game | Road test |
|---|---|---|
| G6E Turbo | 13.9 | 13.3 (carsales) |
| F6 Typhoon | 14.0 manual, 13.9 automatic | 13.9 claimed for the 2004 car (autotrader.co.nz) |
| F6 | 13.4 manual, 13.3 automatic | 13.3 automatic (Wheels, quoted on an owners' forum) |
| Maloo R8 | 13.6 manual, 13.7 automatic | None found for this model; HSV claimed 13.3 to 13.5 for the lighter, slightly less powerful one before it |
| Cortina TD 4.1 | 16.5 manual | 17.4 (road test of the TC with the same engine) |

The G6E Turbo could be brought closer only by a grip figure of 0.85, where the game's traction rule steps up and it would
run 13.1, quicker than the dearer Typhoon with the same power. It stays at 0.84.

The turbo converters are set at 2,000 to 2,100 rpm for the reason given for the 135i and Stinger.

## Japanese heroes

| Car | Power, torque, weight | Ratios | Tyre |
|---|---|---|---|
| Honda S2000 (AP1) | Published: 240 PS, 208 Nm (Honda), 1,259 kg (carsales) | Confirmed (hondanews.com). The 4.756 diff here is the 4.1 diff times the car's 1.16 reduction gear | 225/50R16 rear |
| Subaru WRX STI (2006) | Published: 206 kW, 392 Nm, 1,495 kg (carsales) | 2004 to 2006 STI (subimods.com), 3.9 diff | 225/45R17 |
| Nissan Skyline R32 GT-R | Published: 206 kW, 353 Nm, 1,480 kg (Nissan catalogue on goo-net-exchange.com) | Confirmed (same) | 225/50R16 |
| Toyota Supra Turbo (A80) | Published export figures: 320 hp, 427 Nm, 1,565 kg (supercars.net). Japanese cars were rated at 276 hp | Confirmed: V160 six-speed, 3.133 diff; A340E automatic, 3.769 diff (supraforums.com) | 255/40R17 rear |
| Nissan Skyline R34 GT-R V-spec | Published: 392 Nm, 1,560 kg. Power is 327 hp, the figure usually measured; Nissan claimed 276 (fantasycars.com, quoting Top Gear) | Confirmed: Getrag six-speed, 3.545 diff (j-garage.com) | 245/40R18 |

Drag is published for the STI (0.33), the R32 (0.40) and the R34 (0.34). Redline is published for the S2000, Supra and R34.
Still estimates: the other drag and redline figures, grip, power band, tuning value, reliability, converter stall speed and price.

| Car | Game | Road test |
|---|---|---|
| S2000 | 14.3 | 14.0 (retrorides.com.au); Honda claimed 14.5 |
| WRX STI | 13.6 | 13.6 for the 300 hp US car (Road and Track, on cars101.com) |
| R32 GT-R | 13.2 | 13.1 (whichcar) |
| Supra Turbo | 13.2 manual, 13.8 automatic | 13.1 (Car and Driver) and 13.5 (Road and Track), manual |
| R34 GT-R | 12.6 | 12.2 (magazine tests, Wikipedia) |

## Classics

| Car | Power, torque, weight | Ratios | Tyre |
|---|---|---|---|
| Datsun 1600 | Published: 96 hp SAE gross, 133 Nm, 920 kg (motrs.au, automobile-catalog.com) | Published, 3.889 diff (motrs.au; uniquecarsandparts.com.au gives 3.700) | 5.60-13 |
| Jensen Interceptor 383 Mk II | Published: 270 hp net (Wikipedia; 330 gross), 1,675 kg (carfolio.com). Torque is the gross 420 lb-ft (barnfinds.com) | TorqueFlite 727 at its usual 2.45 and 1.45; 2.88 diff confirmed (carfolio.com, aronline.co.uk) | 185VR15 |
| Triumph TR7 | Published: 105 hp, 161 Nm, 1,000 kg (uniquecarsandparts.com, carfolio.com) | Confirmed four-speed, 3.63 diff (uniquecarsandparts.com) | 185/70R13 |
| MGB roadster | Published: 95 hp net, 149 Nm, 920 kg (carfolio.com) | Early gearbox, 3.909 diff (mg-cars.org.uk) | from its published 17.9 mph per 1,000 rpm |
| Rover 3500 SD1 | Published: 153 hp, 269 Nm, 1,372 kg (carfolio.com) | Confirmed, both 3.08 diff (rover-passion.com). The automatic is a Borg-Warner 65 with the same ratios as the 35 | 185/70R14 |
| Toyota 2000GT | Published: 148 hp gross, 175 Nm, 1,120 kg (Toyota, carfolio.com) | Confirmed, 4.375 diff (supercars.net) | 165HR15 |
| Mazda 929 coupe (1976) | Published for Australia: 59 kW, 132 Nm, 1,055 kg (carsguide) | Closest: its RX-4 sister (ausrotary.com, mazdatrix.com); automatic as other Jatco three-speeds here; 3.9 diff estimated from the RX-2 | estimate |

Drag is published for the Rover only (0.39). Redline is published for the Datsun and MGB. Still estimates: the other drag and
redline figures, grip, power band, tuning value, reliability, converter stall speed and price. The 2000GT is $280,000, a
game price set so players can reach it; real ones sell for about US$800,000 to US$1,045,000 (supercars.net).

| Car | Game | Road test |
|---|---|---|
| Datsun 1600 | 17.8 | 19.5 (uniquecarsandparts.com.au), 18.6 simulated (automobile-catalog.com) |
| Jensen Interceptor | 15.2 | 15.0 (carfolio.com) and 15.7 (Autocar, earlier 3.07 diff car) |
| Triumph TR7 | 17.6 | 17.0 (carfolio.com) |
| MGB | 17.9 | 18.7 (carfolio.com) |
| Rover SD1 | 17.3 manual, 17.1 automatic | 17 (carpeek.wordpress.com) |
| Toyota 2000GT | 16.3 | 16.6 (Road and Track) |
| Mazda 929 | 19.8 manual, 20.4 automatic | 18.9 (fastestlaps.com) |

## Toyota MR2

The Australian car, 1994 on: 125 kW, 186 Nm, 1,278 kg, manual only (carsales). S54 gearbox and 4.176 diff from owners
(toyotanation.com); the diff may differ for Australia. The game runs 15.2; no quarter-mile test was found, 0-100 km/h is 7.4 s
(carsales). Tyre size, drag, redline, grip, power band, tuning value, reliability and price are estimates. The Turbo was never
officially sold here (Wheels, on magzter.com), so it is now a rare find.

## The last Australian Mitsubishis

| Car | Power, torque, weight | Ratios | Tyre |
|---|---|---|---|
| Magna VR-X AWD (2004) | Published: 159 kW, 318 Nm, 1,686 kg (Mitsubishi brochure, 2005; carsales gives 1,694 kg) | Confirmed, automatic only, 3.684 diff (same) | 215/60R16 |
| Mitsubishi 380 | Published: 175 kW, 343 Nm (goauto), 1,625 kg manual (brochure; the automatic is 1,665) | Confirmed, both gearboxes and diffs (Mitsubishi Series III brochure, 2008) | 215/60R16 |
| TMR 380 (2008) | Published: 230 kW, 442 Nm (carsales; a 2025 listing says 422). Weight is an estimate: carsales lists only a 1,607 kg tare, below the ordinary VRX | As the 380 automatic, the gearbox it kept | 225/45R19 (tradeuniquecars.com.au; carsales gives 225/40) |

Still estimates for all three: drag, redline, grip, power band, tuning value, reliability, converter stall speed and price. The
TMR price follows a 2025 asking price of $49,000 (carsales). It is marked `rare`: one of 20 built, so it is met as a
special car or, now and then, for sale as a rare find.

| Car | Game | Road test |
|---|---|---|
| Magna VR-X AWD | 15.6 | 15.8 simulated (automobile-catalog.com) |
| Mitsubishi 380 | 15.6 manual, 15.8 automatic | 15.5 to 15.6 automatic, Mitsubishi's own testing (goauto) |
| TMR 380 | 14.8 | 15.7 (tradeuniquecars.com.au), 15.4 (Wheels, quoted on a forum); 14.0 was predicted for the show car |

The real TMR had its low-down power cut to calm the front wheels. The game has no setting for that, so a 1,700 rpm converter
stands in for a little of it and the game's car is still quicker than the tests.

## Rare finds

Special versions, marked `rare`, for sale only through `js/systems/rare-finds.js`.

| Car | Power, torque, weight | Ratios | Tyre |
|---|---|---|---|
| Soarer 2.5GT-T manual | Published: 206 kW, 378 Nm, 1,560 kg (Toyota catalogue on goo-net-exchange.com) | Confirmed, 4.083 diff (same) | 225/55R16 |
| Lexus IS200 TTE | Published: 153 kW (Wikipedia; TTE's sheet says 150), 247 Nm (TTE sheet on scribd.com). Weight is the game's IS200 plus 20 kg for the kit, an estimate | As the IS200 | As the IS200 |
| Triumph TR7 Sprint | Published: 127 bhp, 1,083 kg; 165 Nm estimated (Wikipedia) | Rover SD1 five-speed, 3.9 diff (motorsportmagazine.com) | 185/70R13 |
| Ralliart Magna | Published: 180 kW, 333 Nm; 1,470 kg worked out from its published 122.4 kW a tonne (carsales) | Manual confirmed, 3.736 diff (Mitsubishi brochure). Automatic closest: the 2005 Magna five-speed | 225/50R17 |
| Mazda MX-5 SP | Published: 157 kW, 289 Nm, 1,119 kg, 7,000 rpm redline (autospeed.com.au). WhichCar lists 150 kW and 280 Nm | Published six-speed (mx5oc.co.uk); 3.636 diff as other facelift six-speeds, not confirmed for the SP | 205/45R16 |
| HSV Coupe 4 | Published: 270 kW, 475 Nm (HSV), 1,830 kg (carfolio; others say 1,802) | Closest: the Adventra, whose driveline it used | 245/35R19 |
| HSV VS GTS-R | Published: 215 kW, 475 Nm, 1,619 kg (carfolio) | T56 with the 0.50 sixth and 3.45 diff published for the GTS 215i (Shannons); the other gears are that gearbox's usual ones | 235/45R17 |
| FPV F6X | Published: 270 kW, 550 Nm, 2,155 kg (carsales) | As the Territory Turbo, confirmed (carsales) | 235/55R18 |
| Mazda RX-4 coupe | Published: 100.7 kW, 157 Nm (carsales), 1,130 kg (carfolio; others up to 1,170). Carfolio gives 85 kW | Australian 13B car, both gearboxes, 3.9 diff (ausrotary.com) | estimate |
| Torana A9X hatch | As the game's SL/R 5000, whose engine it shared: gross figures. About 1,300 kg (motrs.au; WhichCar gives 1,242) | As the SL/R 5000, 3.08 diff (acttoranaclub.org) | estimate |
| Subaru 22B STI | Published: 206 kW, 363 Nm, 1,270 kg | Confirmed, 4.444 diff (goo-net-exchange.com) | 235/40R17 |
| Jensen FF | Net power as the game's Interceptor, which had the same engine; 1,830 kg (carfolio; others 1,727) | TorqueFlite as the Interceptor, 3.07 diff (carfolio) | As the Interceptor |

Still estimates for all: drag, redline (except the MX-5), grip, power band, tuning value, reliability, converter stall speed and price.

| Car | Game | Road test |
|---|---|---|
| Soarer manual | 14.6 | None found |
| IS200 TTE | 15.6 manual, 15.7 automatic | None found |
| TR7 Sprint | 17.0 | None found; 0-60 mph in 8.5 s |
| Ralliart Magna | 15.0 manual, 15.7 automatic | 14.8 and 15.1 (Motor, on supercars.net) |
| MX-5 SP | 14.4 | Low to mid 14s (autospeed.com.au) |
| Coupe 4 | 14.2 | 14.3 (HSV estimate) |
| GTS-R | 14.7 | 14.2 (press figures on hsvdatabase.com.au); 14.8 for the GTS 215i (Shannons) |
| F6X | 14.0 | None found; 0-100 km/h in 5.9 s |
| RX-4 coupe | 17.0 manual, 17.3 automatic | None found |
| Torana A9X | 14.6 | 15.4 (acttoranaclub.org) |
| 22B STI | 13.7 | 13.8 (WhichCar) |
| Jensen FF | 15.7 | 16.1 (carfolio) |

The game's times drop sharply where grip passes 0.85 and 0.93, so six of these cars sit at 0.84 to land near their road tests.

## The GT-P and the Barra Cortina

| Car | Power, torque, weight | Ratios | Tyre |
|---|---|---|---|
| FPV GT-P (FG, supercharged 5.0) | Published: 335 kW at 5,750 rpm, 570 Nm at 2,200 to 5,500 rpm; 1,845 kg (carsales) and 1,863 kg (goauto), 1,855 used | Closest: FPV F6 (FG), both gearboxes and diffs. No published ratios found | 245/35R19 (goauto) |
| Cortina TD with a Barra | The FPV F6 engine above. 1,250 kg is an estimate: the TD plus 80 kg | FPV F6 gearboxes; 3.25 nine-inch diff as in a real Barra TD (streetmachine.com.au) | As the Cortina TD |

Still estimates: drag, redline, grip, power band, converter stall speed, reliability and price.

The GT-P gains more from intake, exhaust and ECU parts than other cars (`forCar` in `UPGRADE_PATHS`). This is a design choice, aimed at just
over 400 kW at the wheels from a flash tune and dyno, as an owner of one reported. No published dyno sheet was found. The full build is balance, not data.

Swap prices follow published Australian costs: about $15,000 to $20,000 doing it yourself (driftpartsclassifieds.com) and $35,000 to $40,000 for a
finished job (4x4australia.com.au).

Typical runs by a computer driver, manual gearboxes except the M5. Full build is every upgrade and a dyno tune.

| Car | Stock | Flash tune | Full build | Full build, Avalon mile | Full build, You Yangs top speed |
|---|---|---|---|---|---|
| M5 | 12.3 | 12.1 | 9.5 | 26.7 s | 340 km/h |
| RS4 | 11.8 | 11.6 | 9.4 | 27.6 s | 311 km/h |
| GT-P | 13.2 | 12.3 | 9.3 | 24.8 s | 359 km/h |
| Barra Cortina | 12.1 | 11.9 | 9.2 | 26.1 s | 287 km/h |

## Carby cars

Sixteen cars were built with carburettors (`CARBY_CARS` in `js/data/vehicles.js`) and have their own intake, exhaust and ignition parts.

| Car | What was found |
|---|---|
| Torana SL/R 5000, A9X | Rochester Quadrajet on the 308 (classiccarbs.com.au) |
| Falcon XY GT | Autolite 4300 four-barrel (supercars.net) |
| Charger E49 | Three Weber 45 DCOE (uniquecarsandparts.com) |
| Rover SD1 | Twin Zenith-Strombergs in Australia, 1979 and 1981; fuel injected cars followed (roversd1australia.com). The game's 153 hp is the carburettor car |
| MGB | A Weber 45 DCOE conversion is sold for it (mossmotors.com) |
| Sniper EFI | Two-barrel (350 hp) and four-barrel (650 hp) versions, about $3,200 to $3,700 as a kit in Australia (enginemaster.com.au, trademe.co.nz) |
| Throttle bodies | Made to bolt on in place of a Weber DCOE (jenvey.co.uk) |

The other cars' original carburettors, and which aftermarket part suits which car, are general knowledge and not looked up one by one.

Gains and part prices are balance, not data: a full build makes about what it did with EFI parts, except the E49 and 2000GT, which already have triple
carburettors and make about 3% less. The conversion adds no power because back-to-back dyno tests found almost none (enginelabs.com).

Best quarter mile with every intake, exhaust and ignition part and an average dyno tune, stock tyres:

| Car | Stock | With EFI parts (before) | With carby parts |
|---|---|---|---|
| Beetle 1600 | 20.33 | 19.03 | 19.02 |
| Cortina TD | 16.41 | 15.37 | 15.36 |
| Torana SL/R 5000 | 14.74 | 13.80 | 13.79 |
| Charger E49 | 13.81 | 12.93 | 13.01 |
| 2000GT | 16.22 | 15.21 | 15.28 |
