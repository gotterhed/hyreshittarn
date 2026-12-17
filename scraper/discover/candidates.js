// Omgång 3 (sokbostad.se, hemie, kommunernas listor m.fl.). Tidigare omgångar finns i git-historiken.
const C = (city, name, home, extra = {}) => ({ city, name, home, ...extra });
const L = (city, ...doms) => doms.map(d => C(city, d, `https://www.${d}/`));
module.exports = [
  ...L('linkoping', 'lidensfastigheter.se', 'colive.se', 'enklahem.se', 'wagellforvaltning.se', 'centrumforvaltning.se',
    'duvkullen.com', 'hanso.se', 'stahl.se', 'isidorum.se', 'prifo.se', 'victoriapark.se', 'duvanfast.se',
    'fahlinforvaltning.se', 'vufastigheter.se', 'hemang.se', 'selldin.com', 'stubor.se', 'pionero.se', 'a-gruppen.se',
    'reliwe.se', 'gotec.se', 'ganstahus.se', 'hembygden.se', 'svanenfastigheter.se', 'tryggum.se', 'westergrens.se',
    'pefastighetspartner.se', 'fastighetsablinden.se', 'mantorpsangar.se', 'astoria.se', 'bergskroken.se'),
  ...L('vasteras', 'bfl.se', 'carpenterhus.se', 'tunafors.se', 'stadsklockan.se', 'centerplan.se', 'jenso.se',
    'm2gruppen.se', 'vasterasfastigheter.se'),
  ...L('goteborg', 'lincolnfastigheter.se', 'bobolagen.se', 'lembla.se', 'trollangen.se', 'dynamofastigheter.se',
    'vestlundbolagen.se', 'svanstrom.se', 'kallhagefastigheter.se', 'pfeil-fastigheter.se', 'gothianen.se',
    'ytterbygg.se', 'annehem.se', 'atmosfarhus.se', 'bovista.se', 'curtlundahl.se', 'fo-peterson.se',
    'lejonstaden.se', 'novier.se', 'tornstaden.se', 'valhallafastigheter.se', 'sveaviken.se', 'stenafastigheter.se',
    'hsb.se/goteborg', 'egnahemsbolaget.se', 'familjebostader.com', 'gardstensbostader.se', 'chalmersstudentbostader.se'),
  ...L('jonkoping', 'hpboende.se', 'kamelia.se', 'linden-fastighetsab.se', 'sbbnorden.se', 'jkpgstudentbostader.se',
    'fastighetsagarna.se', 'lfj.se', 'brandkarr.se', 'nordiskafastigheter.se'),
  ...L('karlstad', 'dorfab.se', 'mpam.se', 'rudsgard.se', 'sverigehuset.se', 'apartmentbostad.se', 'aprima.se',
    'ewerbring.se', 'kareliainvest.se', 'acasabostad.se', 'croisette.se', 'grava.se', 'herno.se',
    'kronoparkenhills.se', 'lofbergsfastigheter.se', 'nischer.se', 'nyeds.se', 'steijnernordh.se', 'slatto.se'),
];
