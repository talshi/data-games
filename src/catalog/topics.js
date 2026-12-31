// Topic membership is independent of catalog sections and durable route IDs.
// Reserved IDs have no link or count until their matching source is live.
export const topics=[
 {id:'environment',label:'סביבה ואנרגיה',ids:['global-temperature','jerusalem-rainfall','station-rainfall','ims-station-temperature','kinneret-level','dead-sea-level','reported-sulfur-oxides','mauna-loa-co2','electricity-mix','coastal-lines','earthquakes','wildlife-observations','tel-aviv-wind']},
 {id:'transport',label:'תחבורה ובטיחות',ids:['transit','planned-bus-trips','bus-validations','rail-station-punctuality','bus-comparison','road-accidents']},
 {id:'society',label:'אוכלוסייה וחברה',ids:['names','customs-release-times','aliyah-monthly','country-population','cpi','knesset-plenum','knesset-laws','knesset-committees','knesset-laws-by-knesset','knesset-factions']},
 {id:'places',label:'מקומות ומפות',ids:['localities','places','osm-playgrounds','historical-maps']},
 {id:'science',label:'מדע, תרבות ויום־יום',ids:['exoplanets','smithsonian','historical-public-libraries','uk-museum-visits','wiki','food-labels']},
];
