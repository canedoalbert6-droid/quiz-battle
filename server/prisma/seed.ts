import { PrismaClient } from '@prisma/client';

const prisma = new PrismaClient();

const questions = [
  // EASY QUESTIONS (Rounds 1-3)
  { questionText: "What is the capital of France?", correctAnswer: "Paris", wrongAnswers: ["London", "Berlin", "Madrid"], category: "Geography", difficulty: "Easy" },
  { questionText: "Which planet is known as the Red Planet?", correctAnswer: "Mars", wrongAnswers: ["Venus", "Jupiter", "Saturn"], category: "Science", difficulty: "Easy" },
  { questionText: "Who painted the Mona Lisa?", correctAnswer: "Leonardo da Vinci", wrongAnswers: ["Pablo Picasso", "Vincent van Gogh", "Claude Monet"], category: "Art", difficulty: "Easy" },
  { questionText: "What is the largest ocean on Earth?", correctAnswer: "Pacific Ocean", wrongAnswers: ["Atlantic Ocean", "Indian Ocean", "Arctic Ocean"], category: "Geography", difficulty: "Easy" },
  { questionText: "How many legs does a spider have?", correctAnswer: "8", wrongAnswers: ["6", "10", "12"], category: "Science", difficulty: "Easy" },
  { questionText: "What is the primary language spoken in Brazil?", correctAnswer: "Portuguese", wrongAnswers: ["Spanish", "English", "French"], category: "General", difficulty: "Easy" },
  { questionText: "Which fruit is said to have kept the doctor away?", correctAnswer: "Apple", wrongAnswers: ["Banana", "Orange", "Pear"], category: "General", difficulty: "Easy" },
  { questionText: "What is the name of Mickey Mouse's dog?", correctAnswer: "Pluto", wrongAnswers: ["Goofy", "Donald", "Daisy"], category: "Pop Culture", difficulty: "Easy" },
  { questionText: "In which country are the Great Pyramids of Giza located?", correctAnswer: "Egypt", wrongAnswers: ["Mexico", "Peru", "China"], category: "Geography", difficulty: "Easy" },
  { questionText: "What color are emeralds?", correctAnswer: "Green", wrongAnswers: ["Red", "Blue", "Yellow"], category: "General", difficulty: "Easy" },

  // MEDIUM QUESTIONS (Rounds 4-7)
  { questionText: "Which element has the chemical symbol 'O'?", correctAnswer: "Oxygen", wrongAnswers: ["Gold", "Silver", "Iron"], category: "Science", difficulty: "Medium" },
  { questionText: "Who wrote '1984'?", correctAnswer: "George Orwell", wrongAnswers: ["Aldous Huxley", "Ray Bradbury", "J.R.R. Tolkien"], category: "Literature", difficulty: "Medium" },
  { questionText: "What is the smallest country in the world?", correctAnswer: "Vatican City", wrongAnswers: ["Monaco", "San Marino", "Liechtenstein"], category: "Geography", difficulty: "Medium" },
  { questionText: "In which year did the Titanic sink?", correctAnswer: "1912", wrongAnswers: ["1905", "1920", "1915"], category: "History", difficulty: "Medium" },
  { questionText: "What is the currency of Japan?", correctAnswer: "Yen", wrongAnswers: ["Won", "Yuan", "Ringgit"], category: "General", difficulty: "Medium" },
  { questionText: "Who is known as the 'King of Pop'?", correctAnswer: "Michael Jackson", wrongAnswers: ["Elvis Presley", "Prince", "Freddie Mercury"], category: "Pop Culture", difficulty: "Medium" },
  { questionText: "Which planet has the most moons?", correctAnswer: "Saturn", wrongAnswers: ["Jupiter", "Mars", "Neptune"], category: "Science", difficulty: "Medium" },
  { questionText: "What is the hardest natural substance on Earth?", correctAnswer: "Diamond", wrongAnswers: ["Gold", "Iron", "Steel"], category: "Science", difficulty: "Medium" },
  { questionText: "Who discovered Penicillin?", correctAnswer: "Alexander Fleming", wrongAnswers: ["Marie Curie", "Isaac Newton", "Albert Einstein"], category: "History", difficulty: "Medium" },
  { questionText: "What is the capital of Australia?", correctAnswer: "Canberra", wrongAnswers: ["Sydney", "Melbourne", "Brisbane"], category: "Geography", difficulty: "Medium" },

  // HARD QUESTIONS (Rounds 8-10)
  { questionText: "What is the main ingredient in the Middle Eastern dish 'Hummus'?", correctAnswer: "Chickpeas", wrongAnswers: ["Lentils", "Broad beans", "Peas"], category: "Food", difficulty: "Hard" },
  { questionText: "Which artist recorded the album 'Dark Side of the Moon'?", correctAnswer: "Pink Floyd", wrongAnswers: ["Led Zeppelin", "The Beatles", "The Rolling Stones"], category: "Pop Culture", difficulty: "Hard" },
  { questionText: "What is the capital of Kazakhstan?", correctAnswer: "Astana", wrongAnswers: ["Almaty", "Bishkek", "Tashkent"], category: "Geography", difficulty: "Hard" },
  { questionText: "Who was the first woman to win a Nobel Prize?", correctAnswer: "Marie Curie", wrongAnswers: ["Mother Teresa", "Rosalind Franklin", "Jane Goodall"], category: "History", difficulty: "Hard" },
  { questionText: "Which programming language was created by Bjarne Stroustrup?", correctAnswer: "C++", wrongAnswers: ["Java", "Python", "Ruby"], category: "Tech", difficulty: "Hard" },
  { questionText: "What is the chemical formula for table salt?", correctAnswer: "NaCl", wrongAnswers: ["H2O", "CO2", "KCl"], category: "Science", difficulty: "Hard" },
  { questionText: "In Greek mythology, who is the god of the underworld?", correctAnswer: "Hades", wrongAnswers: ["Zeus", "Poseidon", "Apollo"], category: "Mythology", difficulty: "Hard" },
  { questionText: "What is the longest river in the world?", correctAnswer: "Nile", wrongAnswers: ["Amazon", "Yangtze", "Mississippi"], category: "Geography", difficulty: "Hard" },
  { questionText: "Which battle took place in 1066?", correctAnswer: "Battle of Hastings", wrongAnswers: ["Battle of Waterloo", "Battle of Agincourt", "Battle of Gettyburg"], category: "History", difficulty: "Hard" },
  { questionText: "What is the functional unit of the kidney?", correctAnswer: "Nephron", wrongAnswers: ["Neuron", "Alveolus", "Capillary"], category: "Science", difficulty: "Hard" },

  // EXTRA GEOGRAPHY
  { questionText: "Which desert is the largest in the world?", correctAnswer: "Antarctic Desert", wrongAnswers: ["Sahara Desert", "Gobi Desert", "Arabian Desert"], category: "Geography", difficulty: "Hard" },
  { questionText: "Mount Everest is located in which mountain range?", correctAnswer: "Himalayas", wrongAnswers: ["Andes", "Alps", "Rockies"], category: "Geography", difficulty: "Medium" },
  
  // EXTRA SCIENCE
  { questionText: "What is the speed of light?", correctAnswer: "299,792,458 m/s", wrongAnswers: ["150,000,000 m/s", "500,000,000 m/s", "1,000,000,000 m/s"], category: "Science", difficulty: "Hard" },
  { questionText: "What is the boiling point of water at sea level?", correctAnswer: "100°C", wrongAnswers: ["90°C", "110°C", "120°C"], category: "Science", difficulty: "Easy" },

  // EXTRA TECH
  { questionText: "Who is the co-founder of Microsoft?", correctAnswer: "Bill Gates", wrongAnswers: ["Steve Jobs", "Mark Zuckerberg", "Jeff Bezos"], category: "Tech", difficulty: "Easy" },
  { questionText: "What does 'CPU' stand for?", correctAnswer: "Central Processing Unit", wrongAnswers: ["Computer Personal Unit", "Central Process Utilitiy", "Core Processing Unit"], category: "Tech", difficulty: "Easy" },
  
  // EXTRA HISTORY
  { questionText: "Who was the first President of the United States?", correctAnswer: "George Washington", wrongAnswers: ["Thomas Jefferson", "Abraham Lincoln", "John Adams"], category: "History", difficulty: "Easy" },
  { questionText: "In what year did World War II end?", correctAnswer: "1945", wrongAnswers: ["1918", "1939", "1950"], category: "History", difficulty: "Medium" }
];

async function main() {
  console.log('Clearing old questions...');
  await prisma.question.deleteMany();

  console.log('Seeding new questions...');
  for (const q of questions) {
    await prisma.question.create({ 
      data: {
        ...q,
        wrongAnswers: q.wrongAnswers.join(',') // SQLite string format
      } 
    });
  }
  console.log('Question bank refreshed with real content.');
}


main()
  .catch((e) => { console.error(e); process.exit(1); })
  .finally(async () => { await prisma.$disconnect(); });
