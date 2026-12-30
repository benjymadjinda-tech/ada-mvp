const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const learningSamples = [
  {
    slug: "math",
    name: "Mathématiques",
    icon: "∫",
    lesson: "Additionner des fractions de même dénominateur",
    content:
      "Quand deux fractions ont le même dénominateur, garde ce dénominateur et additionne les numérateurs. Simplifie ensuite le résultat si possible.",
    exercise: "Calcule 1/4 + 2/4.",
    answer: "3/4",
    correction:
      "Les dénominateurs sont identiques : 1 + 2 = 3. Le résultat est donc 3/4."
  },
  {
    slug: "code",
    name: "Programmation",
    icon: "</>",
    lesson: "Déclarer une constante en JavaScript",
    content:
      "En JavaScript, const déclare une variable qui ne sera pas réassignée. let convient quand sa valeur doit changer.",
    exercise:
      "Quel mot-clé JavaScript utilise-t-on pour déclarer une variable qui ne sera pas réassignée ?",
    answer: "const",
    correction:
      "La réponse est const : ce mot-clé empêche de réassigner la variable. Il n’empêche pas toujours de modifier le contenu d’un objet."
  },
  {
    slug: "french",
    name: "Français",
    icon: "✍",
    lesson: "Accorder le verbe avec le sujet",
    content:
      "Le verbe s’accorde avec son sujet. Repère le sujet, puis vérifie sa personne et son nombre.",
    exercise: "Complète : « Les élèves (finir) leur exercice. »",
    answer: "finissent",
    correction:
      "Le sujet « les élèves » est à la troisième personne du pluriel. Au présent, finir devient « finissent »."
  },
  {
    slug: "physics",
    name: "Physique-Chimie",
    icon: "⚗",
    lesson: "Calculer une vitesse moyenne",
    content:
      "La vitesse moyenne se calcule en divisant la distance parcourue par la durée du trajet : vitesse = distance ÷ durée.",
    exercise:
      "Un cycliste parcourt 30 km en 2 h. Quelle est sa vitesse moyenne en km/h ? Réponds sans l’unité.",
    answer: "15",
    correction:
      "On divise la distance par la durée : 30 ÷ 2 = 15. La vitesse moyenne est de 15 km/h."
  },
  {
    slug: "science",
    name: "Sciences de la vie",
    icon: "⚛",
    lesson: "Comprendre la photosynthèse",
    content:
      "Pendant la photosynthèse, les plantes utilisent la lumière, l’eau et le dioxyde de carbone pour produire des sucres et libérer de l’oxygène.",
    exercise:
      "Quel gaz, noté CO₂, les plantes absorbent-elles pendant la photosynthèse ?",
    answer: "CO2",
    correction:
      "Les plantes absorbent le dioxyde de carbone (CO₂), puis rejettent notamment de l’oxygène."
  },
  {
    slug: "history",
    name: "Histoire-Géo",
    icon: "🏛",
    lesson: "Un repère de la Révolution française",
    content:
      "La Révolution française commence en 1789. La prise de la Bastille, le 14 juillet, est l’un de ses repères les plus connus.",
    exercise: "En quelle année débute la Révolution française ?",
    answer: "1789",
    correction:
      "La Révolution française débute en 1789. La prise de la Bastille a lieu le 14 juillet de cette année."
  },
  {
    slug: "lang",
    name: "Langues",
    icon: "文",
    lesson: "Traduire un mot courant en anglais",
    content:
      "Pour retenir un mot, relie-le à une image ou à une phrase simple. « Apple » signifie « pomme » en français.",
    exercise: "Traduis le mot anglais « apple » en français.",
    answer: "pomme",
    correction: "« Apple » se traduit par « pomme » en français."
  },
  {
    slug: "business",
    name: "Économie / Business",
    icon: "📊",
    lesson: "Calculer un écart simple entre coût et prix",
    content:
      "Pour calculer l’écart entre un prix de vente et un coût, soustrais le coût du prix de vente. Ce résultat n’inclut pas les autres dépenses.",
    exercise:
      "Un article coûte 12 € et est vendu 20 €. Quel est l’écart entre le prix de vente et le coût ? Réponds en euros, sans unité.",
    answer: "8",
    correction:
      "On soustrait le coût du prix de vente : 20 − 12 = 8 €. Les autres dépenses ne sont pas prises en compte ici."
  }
];

async function main() {
  for (const sample of learningSamples) {
    const subject = await prisma.subject.upsert({
      where: { slug: sample.slug },
      create: {
        slug: sample.slug,
        name: sample.name,
        icon: sample.icon
      },
      update: { name: sample.name, icon: sample.icon }
    });

    const existingLesson = await prisma.lesson.findFirst({
      where: { subjectId: subject.id, title: sample.lesson }
    });
    const lesson = existingLesson
      ? await prisma.lesson.update({
          where: { id: existingLesson.id },
          data: { content: sample.content, order: 1, durationMin: 5 }
        })
      : await prisma.lesson.create({
          data: {
            subjectId: subject.id,
            title: sample.lesson,
            content: sample.content,
            order: 1,
            durationMin: 5
          }
        });

    const existingExercise = await prisma.exercise.findFirst({
      where: { lessonId: lesson.id, title: "Vérifie ta compréhension" }
    });
    const exerciseData = {
      prompt: sample.exercise,
      correctAnswer: sample.answer,
      correction: sample.correction,
      order: 1
    };
    if (existingExercise) {
      await prisma.exercise.update({
        where: { id: existingExercise.id },
        data: exerciseData
      });
    } else {
      await prisma.exercise.create({
        data: {
          lessonId: lesson.id,
          title: "Vérifie ta compréhension",
          ...exerciseData
        }
      });
    }
  }
}

main()
  .catch((error) => {
    console.error("Échec de l’initialisation des exemples d’apprentissage.");
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
