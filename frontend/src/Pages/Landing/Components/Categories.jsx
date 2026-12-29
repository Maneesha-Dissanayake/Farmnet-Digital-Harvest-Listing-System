import React from 'react';
import catVegetable from '../../../Assets/Images/cat-vegetable.png';
import catFruits from '../../../Assets/Images/cat-fruits.png';
import catHarvestedRice from '../../../Assets/Images/cat-harvested-rice.png';
import catMixedItems from '../../../Assets/Images/cat-mixed-items.png';
import { useNavigate } from 'react-router-dom';

  const CATEGORY_ROUTE_MAP = {
    Vegetables: 'Vegetables',
    Fruits: 'Fruits',
    'Harvested Rice': 'Grains & Legumes',
    'Mixed Items': 'All Categories',
  };

function Categories() {
  // Category data array
  const categories = [
    { name: 'Vegetables', image: catVegetable },
    { name: 'Fruits', image: catFruits },
    { name: 'Harvested Rice', image: catHarvestedRice },
    { name: 'Mixed Items', image: catMixedItems },
  ];

  const navigate = useNavigate();

  const handleCategoryClick = (label) => {
    const targetCategory = CATEGORY_ROUTE_MAP[label] || 'All Categories';
    navigate(`/products?category=${encodeURIComponent(targetCategory)}`);
  };


  return (
    // Categories section container
    <section className="bg-white py-16">
      <div className="max-w-7xl mx-auto px-6 text-center">
        {/* Section Heading */}
        <h2 className="text-[20px] font-semibold text-[#191C1E] tracking-normal mb-10 font-sans">
          Browse Harvest Collections
        </h2>

        {/* Category cards */}
        <div className="grid grid-cols-2 md:grid-cols-4 gap-8">
          {categories.map((cat, index) => (
            <button
           key={index}
           type="button"
           onClick={() => handleCategoryClick(cat.name)}
           className="flex flex-col items-center cursor-pointer group font-sans focus:outline-none"
         >
              {/* Category image container */}
              <div className="w-28 h-28 bg-slate-100 rounded-full flex items-center justify-center overflow-hidden mb-4 shadow-sm group-hover:scale-105 transition-transform duration-200 border border-slate-200/60">
                <img src={cat.image} alt={cat.name} className="w-full h-full object-cover" />
              </div>
              
              {/* Category Title */}
              <h3 className="font-semibold text-[#191C1E] text-base group-hover:text-emerald-700 transition-colors">
                {cat.name}
              </h3>
            </button>
          ))}
        </div>
      </div>
    </section>
  );
}

export default Categories;