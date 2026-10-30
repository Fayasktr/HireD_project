import React from 'react';
import { EmptyFleetState, type EmptyFleetStateProps } from './EmptyFleetState';

export type EmptyFleetModalProps = EmptyFleetStateProps;
export const EmptyFleetModal: React.FC<EmptyFleetModalProps> = (props) => {
  return <EmptyFleetState {...props} />;
};

export default EmptyFleetModal;
