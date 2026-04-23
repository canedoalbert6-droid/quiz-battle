import React, { useEffect } from 'react';
import { motion, useSpring, useTransform } from 'framer-motion';

interface Props {
  value: number;
  className?: string;
}

const AnimatedCounter: React.FC<Props> = ({ value, className }) => {
  const count = useSpring(0, {
    stiffness: 100,
    damping: 30,
    restDelta: 0.001
  });

  const rounded = useTransform(count, (latest) => Math.round(latest));

  useEffect(() => {
    count.set(value);
  }, [value, count]);

  return <motion.span className={className}>{rounded}</motion.span>;
};

export default AnimatedCounter;
