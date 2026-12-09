export interface SeedOption {
  name: string;
  delta?: number;
  isDefault?: boolean;
}

export interface SeedGroup {
  name: string;
  selection: 'SINGLE' | 'MULTIPLE';
  required?: boolean;
  maxSelected?: number;
  options: SeedOption[];
}

export interface SeedItem {
  name: string;
  description: string;
  price: number;
  available?: boolean;
  groups?: SeedGroup[];
  /** Relative popularity when generating demo orders. */
  weight?: number;
}

export interface SeedCategory {
  name: string;
  slug: string;
  items: SeedItem[];
}

const coffeeSize: SeedGroup = {
  name: 'Size',
  selection: 'SINGLE',
  required: true,
  options: [
    { name: 'Regular', isDefault: true },
    { name: 'Large', delta: 60 },
  ],
};

const milk: SeedGroup = {
  name: 'Milk',
  selection: 'SINGLE',
  required: true,
  options: [
    { name: 'Whole milk', isDefault: true },
    { name: 'Oat milk', delta: 50 },
    { name: 'Almond milk', delta: 50 },
  ],
};

const coffeeExtras: SeedGroup = {
  name: 'Extras',
  selection: 'MULTIPLE',
  maxSelected: 3,
  options: [
    { name: 'Extra shot', delta: 70 },
    { name: 'Vanilla syrup', delta: 40 },
    { name: 'Caramel syrup', delta: 40 },
  ],
};

const burgerSide: SeedGroup = {
  name: 'Side',
  selection: 'SINGLE',
  required: true,
  options: [
    { name: 'Fries', isDefault: true },
    { name: 'Sweet potato fries', delta: 120 },
    { name: 'Side salad' },
  ],
};

const burgerExtras: SeedGroup = {
  name: 'Extras',
  selection: 'MULTIPLE',
  maxSelected: 4,
  options: [
    { name: 'Cheddar', delta: 150 },
    { name: 'Smoked bacon', delta: 220 },
    { name: 'Fried egg', delta: 180 },
    { name: 'Jalapeños', delta: 90 },
  ],
};

const friesSize: SeedGroup = {
  name: 'Size',
  selection: 'SINGLE',
  required: true,
  options: [
    { name: 'Regular', isDefault: true },
    { name: 'Large', delta: 150 },
  ],
};

export const MENU: SeedCategory[] = [
  {
    name: 'Breakfast',
    slug: 'breakfast',
    items: [
      {
        name: 'Eggs Benedict',
        description: 'Two poached eggs, ham, hollandaise on a toasted English muffin.',
        price: 1190,
        weight: 3,
        groups: [
          {
            name: 'Swap',
            selection: 'SINGLE',
            options: [
              { name: 'Smoked salmon instead of ham', delta: 250 },
              { name: 'Spinach instead of ham' },
            ],
          },
        ],
      },
      {
        name: 'Shakshuka',
        description: 'Eggs baked in spiced tomato and pepper sauce, feta, sourdough.',
        price: 1090,
        weight: 2,
        groups: [
          {
            name: 'Extras',
            selection: 'MULTIPLE',
            options: [
              { name: 'Chorizo', delta: 220 },
              { name: 'Extra sourdough', delta: 120 },
            ],
          },
        ],
      },
      {
        name: 'Avocado Toast',
        description: 'Smashed avocado, chili flakes and lime on sourdough.',
        price: 950,
        weight: 3,
        groups: [
          {
            name: 'Toppings',
            selection: 'MULTIPLE',
            maxSelected: 3,
            options: [
              { name: 'Poached egg', delta: 180 },
              { name: 'Crumbled feta', delta: 130 },
              { name: 'Cherry tomatoes', delta: 90 },
            ],
          },
        ],
      },
      {
        name: 'Buttermilk Pancakes',
        description: 'Stack of three with whipped butter.',
        price: 890,
        weight: 2,
        groups: [
          {
            name: 'Topping',
            selection: 'SINGLE',
            required: true,
            options: [
              { name: 'Maple syrup', isDefault: true },
              { name: 'Fresh berries', delta: 150 },
              { name: 'Nutella and banana', delta: 120 },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Burgers & Mains',
    slug: 'mains',
    items: [
      {
        name: 'Classic Beef Burger',
        description: '180 g dry-aged beef, lettuce, tomato, pickles, house sauce.',
        price: 1390,
        weight: 6,
        groups: [
          {
            name: 'Doneness',
            selection: 'SINGLE',
            required: true,
            options: [
              { name: 'Medium', isDefault: true },
              { name: 'Medium well' },
              { name: 'Well done' },
            ],
          },
          burgerExtras,
          burgerSide,
        ],
      },
      {
        name: 'Crispy Chicken Burger',
        description: 'Buttermilk fried chicken thigh, slaw, spicy mayo.',
        price: 1290,
        weight: 4,
        groups: [burgerExtras, burgerSide],
      },
      {
        name: 'Grilled Salmon',
        description: 'Salmon fillet, crushed new potatoes, lemon butter, greens.',
        price: 1890,
        weight: 2,
      },
      {
        name: 'Mushroom Tagliatelle',
        description: 'Fresh pasta, wild mushrooms, cream, thyme.',
        price: 1450,
        weight: 3,
        groups: [
          {
            name: 'Add',
            selection: 'MULTIPLE',
            options: [
              { name: 'Grilled chicken', delta: 290 },
              { name: 'Truffle oil', delta: 180 },
              { name: 'Extra parmesan', delta: 120 },
            ],
          },
        ],
      },
      {
        name: 'Steak Frites',
        description: '250 g flank steak, fries, peppercorn sauce.',
        price: 2290,
        weight: 2,
        available: false,
        groups: [
          {
            name: 'Doneness',
            selection: 'SINGLE',
            required: true,
            options: [
              { name: 'Rare' },
              { name: 'Medium rare', isDefault: true },
              { name: 'Medium' },
            ],
          },
        ],
      },
    ],
  },
  {
    name: 'Salads & Bowls',
    slug: 'salads',
    items: [
      {
        name: 'Caesar Salad',
        description: 'Romaine, parmesan, croutons, anchovy dressing.',
        price: 1150,
        weight: 3,
        groups: [
          {
            name: 'Protein',
            selection: 'SINGLE',
            options: [
              { name: 'Grilled chicken', delta: 290 },
              { name: 'Tiger prawns', delta: 390 },
            ],
          },
        ],
      },
      {
        name: 'Salmon Poke Bowl',
        description: 'Marinated salmon, edamame, avocado, pickled ginger, sesame.',
        price: 1490,
        weight: 3,
        groups: [
          {
            name: 'Base',
            selection: 'SINGLE',
            required: true,
            options: [
              { name: 'Sushi rice', isDefault: true },
              { name: 'Quinoa', delta: 100 },
              { name: 'Mixed greens' },
            ],
          },
        ],
      },
      {
        name: 'Greek Salad',
        description: 'Tomato, cucumber, olives, red onion, feta, oregano.',
        price: 990,
        weight: 2,
      },
    ],
  },
  {
    name: 'Sides',
    slug: 'sides',
    items: [
      {
        name: 'Fries',
        description: 'Skin-on, sea salt.',
        price: 450,
        weight: 3,
        groups: [friesSize],
      },
      {
        name: 'Sweet Potato Fries',
        description: 'With chipotle mayo.',
        price: 550,
        weight: 2,
        groups: [friesSize],
      },
      {
        name: 'Onion Rings',
        description: 'Beer-battered, smoky ketchup.',
        price: 520,
        weight: 1,
        available: false,
      },
    ],
  },
  {
    name: 'Desserts',
    slug: 'desserts',
    items: [
      {
        name: 'Basque Cheesecake',
        description: 'Burnt top, creamy middle.',
        price: 690,
        weight: 2,
      },
      {
        name: 'Chocolate Fondant',
        description: 'Warm, with a molten center. Takes 12 minutes.',
        price: 750,
        weight: 2,
        groups: [
          {
            name: 'Add',
            selection: 'SINGLE',
            options: [{ name: 'Vanilla ice cream', delta: 150 }],
          },
        ],
      },
      {
        name: 'Tiramisu',
        description: 'Mascarpone, espresso-soaked savoiardi, cocoa.',
        price: 720,
        weight: 1,
      },
    ],
  },
  {
    name: 'Drinks',
    slug: 'drinks',
    items: [
      {
        name: 'Flat White',
        description: 'Double ristretto with silky milk.',
        price: 340,
        weight: 6,
        groups: [coffeeSize, milk, coffeeExtras],
      },
      {
        name: 'Cappuccino',
        description: 'Espresso, steamed milk, thick foam.',
        price: 320,
        weight: 5,
        groups: [coffeeSize, milk, coffeeExtras],
      },
      {
        name: 'Iced Latte',
        description: 'Espresso over ice and cold milk.',
        price: 390,
        weight: 3,
        groups: [coffeeSize, milk, coffeeExtras],
      },
      {
        name: 'Fresh Orange Juice',
        description: 'Squeezed to order.',
        price: 450,
        weight: 3,
        groups: [coffeeSize],
      },
      {
        name: 'Homemade Lemonade',
        description: 'Lemon, mint and a little cane sugar.',
        price: 390,
        weight: 3,
        groups: [
          {
            name: 'Flavor',
            selection: 'SINGLE',
            required: true,
            options: [
              { name: 'Classic', isDefault: true },
              { name: 'Raspberry', delta: 40 },
              { name: 'Ginger', delta: 40 },
            ],
          },
        ],
      },
      {
        name: 'Sparkling Water',
        description: '500 ml bottle.',
        price: 280,
        weight: 2,
      },
    ],
  },
];
